import { AppError } from "@/lib/errors";
import { db } from "@/lib/db";
import { assertValidTransition, orderFulfillmentSchema, orderStatusSchema, type OrderStatus } from "@/modules/orders/model";
import { z } from "zod";
import { publishOrderEvent } from "@/modules/orders/live-events";
import { isD1Runtime } from "@/lib/runtime";
import { createPublicTrackingToken } from "@/modules/orders/tracking-token";
import { workflowActionEventKind } from "@/modules/orders/event-kind";

export const transitionOrderInputSchema = z.object({
  orderId: z.uuid(),
  toStatus: orderStatusSchema,
  reason: z.string().trim().max(500).nullable().optional(),
  confirmPayment: z.boolean().optional().default(false),
}).superRefine((input, context) => {
  if (input.toStatus === "CANCELLED" && !input.reason) context.addIssue({ code: "custom", path: ["reason"], message: "El motivo de cancelación es obligatorio." });
});

export type TransitionOrderInput = z.infer<typeof transitionOrderInputSchema>;
export function canConfirmDelivery(paymentStatus: string) {
  return paymentStatus === "CONFIRMED";
}

/** Idempotent replay never changes an order owner; session ownership applies only to a new order. */
export function resolveOrderOwner(existing: { customerId: string | null } | null, authenticatedCustomerId: string | null) {
  return existing ? existing.customerId : authenticatedCustomerId;
}
export const orderWorkflowActionSchema = z.object({ orderId: z.uuid(), action: z.enum(["CONFIRM_PAYMENT_AND_ORDER", "EXPIRE_PENDING", "MARK_NO_SHOW", "REPORT_PAYMENT", "REJECT_PAYMENT", "REQUIRE_REFUND", "MARK_REFUNDED"]) });
export type OrderWorkflowActionInput = z.infer<typeof orderWorkflowActionSchema>;

const databaseUuidSchema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "UUID inválido");
const manualModifierSchema = z.object({ group: z.string().trim().min(1).max(120), option: z.string().trim().min(1).max(120) });
const manualOrderLineSchema = z.object({
  productId: databaseUuidSchema,
  quantity: z.number().int().min(1).max(20),
  modifiers: z.array(manualModifierSchema).max(20).default([]),
  note: z.string().trim().max(500).nullable().optional(),
});

const publicOrderIntentLineSchema = manualOrderLineSchema.omit({ note: true });
export const createPublicOrderIntentInputSchema = z.object({
  clientReference: z.string().trim().min(16).max(100),
  fulfillment: orderFulfillmentSchema.extract(["PICKUP", "DELIVERY"]).default("PICKUP"),
  customerName: z.string().trim().refine((value) => Array.from(value).length <= 160, "El nombre admite hasta 160 caracteres.").nullable().optional(),
  deliveryAddress: z.string().trim().max(500).nullable().optional(),
  deliveryReference: z.string().trim().max(200).nullable().optional(),
  transferHolderName: z.string().trim().max(160).nullable().optional(),
  lines: z.array(publicOrderIntentLineSchema).min(1).max(100),
}).superRefine((input, context) => {
  if (input.fulfillment !== "DELIVERY") return;
  if (!input.deliveryAddress) context.addIssue({ code: "custom", path: ["deliveryAddress"], message: "La dirección de delivery es obligatoria." });
  if (!input.transferHolderName) context.addIssue({ code: "custom", path: ["transferHolderName"], message: "El titular de la transferencia es obligatorio." });
});

export const createManualOrderInputSchema = z.object({
  fulfillment: orderFulfillmentSchema.default("PICKUP"),
  customerName: z.string().trim().max(160).nullable().optional(),
  customerPhone: z.string().trim().max(32).nullable().optional(),
  tableLabel: z.string().trim().max(32).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  adjustmentAmount: z.number().int().min(-100000000).max(100000000).default(0),
  lines: z.array(manualOrderLineSchema).min(1).max(100),
});

export type CreateManualOrderInput = z.infer<typeof createManualOrderInputSchema>;

type OrderWorkflow = {
  verificationStatus: "PENDING" | "VERIFIED";
  paymentStatus: "NOT_REQUIRED" | "PENDING";
  deliveryAddress: string | null;
  deliveryReference: string | null;
  deliveryFeeAmount: number;
  transferHolderName: string | null;
  publicTrackingToken?: string | null;
  customerId?: string | null;
};

export function transitionOrderData(toStatus: OrderStatus, reason: string | null | undefined, now = new Date()) {
  return {
    status: toStatus,
    confirmedAt: toStatus === "CONFIRMED" ? now : undefined,
    closedAt: ["DELIVERED", "CANCELLED"].includes(toStatus) ? now : undefined,
    cancellationReason: toStatus === "CANCELLED" ? reason : undefined,
  };
}

/** Reuse the already-loaded order events to avoid a second Prisma read after a D1 commit. */
export function latestEventFromOrder<T extends { sequence: bigint }>(events: readonly T[]): T {
  let latest: T | undefined;
  for (const event of events) {
    if (!latest || event.sequence > latest.sequence) latest = event;
  }
  if (!latest) throw new AppError("ORDER_EVENT_MISSING", "No se pudo recuperar el evento del pedido.", 500);
  return latest;
}

type ManualProduct = { id: string; name: string; priceAmount: number; modifierGroups: Array<{ required: boolean; minSelections: number | null; maxSelections: number | null; modifierGroup: { name: string; options: Array<{ name: string; active: boolean }> } }> };

function resolveModifiers(product: ManualProduct, modifiers: CreateManualOrderInput["lines"][number]["modifiers"]) {
  const groups = new Map(product.modifierGroups.map((relation) => [relation.modifierGroup.name, relation]));
  const grouped = new Map<string, string[]>();
  for (const modifier of modifiers) {
    const relation = groups.get(modifier.group);
    if (!relation) throw new AppError("INVALID_MODIFIER", `El modificador ${modifier.group} no está disponible para este producto.`, 400);
    const option = relation.modifierGroup.options.find((item) => item.active && item.name === modifier.option);
    if (!option) throw new AppError("INVALID_MODIFIER", `La opción ${modifier.option} no está disponible para ${modifier.group}.`, 400);
    grouped.set(modifier.group, [...(grouped.get(modifier.group) ?? []), option.name]);
  }
  for (const relation of product.modifierGroups) {
    const count = grouped.get(relation.modifierGroup.name)?.length ?? 0;
    if (relation.required && count < (relation.minSelections ?? 1)) throw new AppError("MISSING_MODIFIER", `Falta completar ${relation.modifierGroup.name}.`, 400);
    if (relation.maxSelections !== null && count > relation.maxSelections) throw new AppError("TOO_MANY_MODIFIERS", `Se seleccionaron demasiadas opciones en ${relation.modifierGroup.name}.`, 400);
  }
  return modifiers.map((modifier) => ({ group: modifier.group, option: grouped.get(modifier.group)?.shift() ?? modifier.option }));
}

async function resolveCurrentProductLines(lines: Array<{ productId: string; quantity: number; modifiers: Array<{ group: string; option: string }>; note?: string | null }>) {
  const productIds = [...new Set(lines.map((line) => line.productId))];
  const products = await db.product.findMany({ where: { id: { in: productIds }, archivedAt: null, published: true, available: true }, include: { modifierGroups: { include: { modifierGroup: { include: { options: true } } } } } }) as ManualProduct[];
  const productsById = new Map(products.map((product) => [product.id, product]));
  const resolvedLines = lines.map((line) => {
    const product = productsById.get(line.productId);
    if (!product) throw new AppError("PRODUCT_NOT_AVAILABLE", "Uno de los productos ya no está disponible.", 400);
    return { productId: product.id, productName: product.name, unitPriceAmount: product.priceAmount, quantity: line.quantity, modifiersSnapshot: resolveModifiers(product, line.modifiers), note: line.note ?? null };
  });
  return { resolvedLines, subtotalAmount: resolvedLines.reduce((total, line) => total + line.unitPriceAmount * line.quantity, 0) };
}

export async function createManualOrder(input: unknown, actorId: string | null, clientReference: string | null = null, reason = "Pedido registrado manualmente", source: "WHATSAPP" | "PUBLIC_MENU" = "WHATSAPP", workflow: OrderWorkflow = { verificationStatus: "VERIFIED", paymentStatus: "NOT_REQUIRED", deliveryAddress: null, deliveryReference: null, deliveryFeeAmount: 0, transferHolderName: null, customerId: null }) {
  const parsed = createManualOrderInputSchema.parse(input);
  const findReused = async () => {
    if (!clientReference) return null;
    const existing = await db.order.findUnique({ where: { clientReference }, include: { lines: true } });
    if (!existing) return null;
    const event = await db.orderEvent.findFirstOrThrow({ where: { orderId: existing.id }, orderBy: { sequence: "desc" } });
    return { order: existing, event, reused: true };
  };
  const replay = await findReused();
  if (replay) return replay;
  const { resolvedLines, subtotalAmount } = await resolveCurrentProductLines(parsed.lines.map((line) => ({ ...line, modifiers: line.modifiers })));
  const totalAmount = subtotalAmount + parsed.adjustmentAmount;
  if (totalAmount < 0) throw new AppError("INVALID_ORDER_TOTAL", "El total del pedido no puede ser negativo.", 400);
  if (isD1Runtime) {
    const { createD1Order } = await import("@/modules/orders/d1-atomic.worker");
    const id = crypto.randomUUID();
    try { await createD1Order({ id, source, fulfillment: parsed.fulfillment, verificationStatus: workflow.verificationStatus, paymentStatus: workflow.paymentStatus, deliveryAddress: workflow.deliveryAddress, deliveryReference: workflow.deliveryReference, deliveryFeeAmount: workflow.deliveryFeeAmount, transferHolderName: workflow.transferHolderName, customerName: parsed.customerName ?? null, customerPhone: parsed.customerPhone ?? null, tableLabel: parsed.tableLabel ?? null, notes: parsed.notes ?? null, subtotalAmount, adjustmentAmount: parsed.adjustmentAmount, totalAmount, clientReference, publicTrackingToken: workflow.publicTrackingToken ?? null, customerId: workflow.customerId ?? null, createdById: actorId, reason, eventKind: source === "PUBLIC_MENU" ? "ORDER_CREATED" : "STATUS_TRANSITION", lines: resolvedLines.map((line) => ({ ...line, id: crypto.randomUUID() })) }); }
    catch (error) { const concurrentReplay = await findReused().catch(() => null); if (concurrentReplay) return concurrentReplay; throw error; }
    const order = await db.order.findUniqueOrThrow({ where: { id }, include: { lines: true } });
    const event = await db.orderEvent.findFirstOrThrow({ where: { orderId: id }, orderBy: { sequence: "desc" } });
    return { order, event, reused: false };
  }
  try { return await db.$transaction(async (tx: { product: typeof db.product; order: typeof db.order; orderEvent: typeof db.orderEvent; $executeRaw: typeof db.$executeRaw }) => {
    const order = await tx.order.create({
      data: {
        source,
        fulfillment: parsed.fulfillment,
        verificationStatus: workflow.verificationStatus,
        paymentStatus: workflow.paymentStatus,
        deliveryAddress: workflow.deliveryAddress,
        deliveryReference: workflow.deliveryReference,
        deliveryFeeAmount: workflow.deliveryFeeAmount,
        transferHolderName: workflow.transferHolderName,
        customerName: parsed.customerName ?? null,
        customerPhone: parsed.customerPhone ?? null,
        tableLabel: parsed.tableLabel ?? null,
        notes: parsed.notes ?? null,
        subtotalAmount,
        adjustmentAmount: parsed.adjustmentAmount,
        totalAmount,
        clientReference,
        publicTrackingToken: workflow.publicTrackingToken ?? null,
        customerId: workflow.customerId ?? null,
        createdById: actorId,
        lines: { create: resolvedLines },
      },
      include: { lines: true },
    });
    const event = await tx.orderEvent.create({ data: { orderId: order.id, toStatus: "RECEIVED", actorId, reason, kind: source === "PUBLIC_MENU" ? "ORDER_CREATED" : "STATUS_TRANSITION" } });
    await publishOrderEvent(tx, event);
    return { order, event, reused: false };
  }); } catch (error) { const concurrentReplay = await findReused().catch(() => null); if (concurrentReplay) return concurrentReplay; throw error; }
}

export async function createPublicOrderIntent(input: unknown, customerId: string | null = null, recoveryOnly = false) {
  const parsed = createPublicOrderIntentInputSchema.parse(input);
  const canonicalLines = (lines: Array<{ productId: string | null; quantity: number; modifiers: Array<{ group: string; option: string }> }>) =>
    lines.map((line) => JSON.stringify([line.productId, line.quantity, line.modifiers.map(({ group, option }) => JSON.stringify([group, option])).sort()])).sort();
  const assertReplay = (order: {
    customerId: string | null; source: string; fulfillment: string; customerName: string | null;
    deliveryAddress: string | null; deliveryReference: string | null; transferHolderName: string | null;
    lines: Array<{ productId: string | null; quantity: number; modifiersSnapshot: unknown }>;
  }) => {
    if (order.customerId !== customerId || order.source !== "PUBLIC_MENU") {
      throw new AppError("ORDER_INTENT_SESSION_CHANGED", "Este intento pertenece a otra sesión. Revisá tus pedidos.", 409);
    }
    if (order.fulfillment !== parsed.fulfillment || order.customerName !== (parsed.customerName ?? null)
      || order.deliveryAddress !== (parsed.deliveryAddress ?? null) || order.deliveryReference !== (parsed.deliveryReference ?? null)
      || order.transferHolderName !== (parsed.transferHolderName ?? null)
      || JSON.stringify(canonicalLines(buildRepeatOrderLines(order.lines))) !== JSON.stringify(canonicalLines(parsed.lines))) {
      throw new AppError("ORDER_INTENT_MISMATCH", "El intento ya registrado tiene otros datos.", 409);
    }
  };
  const existing = await db.order.findUnique({ where: { clientReference: parsed.clientReference }, include: { lines: true } });
  if (existing) {
    assertReplay(existing);
    return { order: existing, event: null, reused: true };
  }
  if (recoveryOnly) throw new AppError("ORDER_INTENT_NOT_REGISTERED", "El intento anterior todavía no aparece registrado. Podés volver a consultar o descartarlo desde el carrito.", 409);
  const settings = await db.menuSettings.findFirstOrThrow();
  const { getOperatingContext } = await import("@/modules/settings/operating-context");
  if (!getOperatingContext(settings).isOpen) throw new AppError("ORDERS_CLOSED", "No estamos tomando pedidos en este momento. Revisá nuestros horarios para volver a pedir.", 409);
  if (parsed.fulfillment === "DELIVERY" && !settings.deliveryEnabled) throw new AppError("DELIVERY_UNAVAILABLE", "El delivery no está disponible en este momento.", 400);
  const deliveryFeeAmount = parsed.fulfillment === "DELIVERY" ? settings.deliveryFeeAmount : 0;
  try {
    const result = await createManualOrder({ fulfillment: parsed.fulfillment, customerName: parsed.customerName ?? null, customerPhone: null, tableLabel: null, notes: "Intención registrada desde el menú. Confirmar recepción por WhatsApp.", adjustmentAmount: deliveryFeeAmount, lines: parsed.lines }, null, parsed.clientReference, "Intención preparada desde el menú público", "PUBLIC_MENU", { verificationStatus: "PENDING", paymentStatus: parsed.fulfillment === "DELIVERY" ? "PENDING" : "NOT_REQUIRED", deliveryAddress: parsed.deliveryAddress ?? null, deliveryReference: parsed.deliveryReference ?? null, deliveryFeeAmount, transferHolderName: parsed.transferHolderName ?? null, publicTrackingToken: createPublicTrackingToken(), customerId });
    if (result.reused) assertReplay(result.order);
    return result;
  } catch (error) {
    const isClientReferenceConflict = error && typeof error === "object" && (("code" in error && error.code === "P2002") || ("message" in error && typeof error.message === "string" && error.message.includes("Order.clientReference")));
    if (isClientReferenceConflict) {
      const concurrent = await db.order.findUniqueOrThrow({ where: { clientReference: parsed.clientReference }, include: { lines: true } });
      assertReplay(concurrent);
      return { order: concurrent, event: null, reused: true };
    }
    throw error;
  }
}

export function buildRepeatOrderLines(sourceLines: Array<{ productId: string | null; quantity: number; modifiersSnapshot: unknown }>) {
  return sourceLines.map((line: { productId: string | null; quantity: number; modifiersSnapshot: unknown }) => {
    const modifiers = Array.isArray(line.modifiersSnapshot) ? line.modifiersSnapshot.flatMap((item: unknown) => {
      if (!item || typeof item !== "object" || !("group" in item) || !("option" in item) || typeof item.group !== "string" || typeof item.option !== "string") return [];
      return [{ group: item.group, option: item.option }];
    }) : [];
    return { productId: line.productId, quantity: line.quantity, modifiers };
  });
}

export async function repeatCustomerOrder(customerId: string, orderId: string, clientReference: string) {
  const source = await db.order.findFirst({ where: { id: orderId, customerId }, include: { lines: true } });
  if (!source) throw new AppError("ORDER_NOT_FOUND", "Pedido no encontrado.", 404);
  if (source.fulfillment === "DINE_IN") throw new AppError("ORDER_REPEAT_UNSUPPORTED", "Este pedido no puede repetirse desde la cuenta.", 409);
  const sourceLines = source.lines as Array<{ productId: string | null; quantity: number; modifiersSnapshot: unknown }>;
  const lines = buildRepeatOrderLines(sourceLines);
  if (lines.some((line) => !line.productId)) throw new AppError("PRODUCT_NOT_AVAILABLE", "Este pedido contiene un producto que ya no puede repetirse.", 409);
  return createPublicOrderIntent({ clientReference, fulfillment: source.fulfillment, lines }, customerId);
}

export async function prepareCustomerOrderRepeat(customerId: string, orderId: string) {
  const source = await db.order.findFirst({ where: { id: orderId, customerId }, include: { lines: true } });
  if (!source) throw new AppError("ORDER_NOT_FOUND", "Pedido no encontrado.", 404);
  if (source.fulfillment === "DINE_IN") throw new AppError("ORDER_REPEAT_UNSUPPORTED", "Este pedido no puede repetirse desde la cuenta.", 409);
  const sourceLines = buildRepeatOrderLines(source.lines as Array<{ productId: string | null; quantity: number; modifiersSnapshot: unknown }>);
  if (sourceLines.some((line) => !line.productId)) throw new AppError("PRODUCT_NOT_AVAILABLE", "Este pedido contiene un producto que ya no puede repetirse.", 409);
  const { resolvedLines, subtotalAmount } = await resolveCurrentProductLines(sourceLines as Array<{ productId: string; quantity: number; modifiers: Array<{ group: string; option: string }> }>);
  return { fulfillment: source.fulfillment, subtotalAmount, lines: resolvedLines.map((line) => ({ productId: line.productId, name: line.productName, priceAmount: line.unitPriceAmount, quantity: line.quantity, modifiers: line.modifiersSnapshot })) };
}

export async function reportCustomerPayment(token: string) {
  if (isD1Runtime) {
    const { reportD1CustomerPayment } = await import("@/modules/orders/d1-atomic.worker");
    const changed = await reportD1CustomerPayment(token);
    if (changed) return { reused: false };
    const existing = await db.order.findUnique({ where: { publicTrackingToken: token }, select: { status: true, fulfillment: true, verificationStatus: true, paymentStatus: true } });
    if (existing?.fulfillment === "DELIVERY" && existing.status === "RECEIVED" && existing.verificationStatus === "PENDING" && existing.paymentStatus === "REPORTED") return { reused: true };
    throw new AppError("PAYMENT_REPORT_NOT_AVAILABLE", "Este pedido no admite informar pago.", 409);
  }
  let reused = false;
  await db.$transaction(async (tx: { order: typeof db.order; orderEvent: typeof db.orderEvent }) => {
    const order = await tx.order.findUnique({ where: { publicTrackingToken: token } });
    if (!order || order.fulfillment !== "DELIVERY" || order.status !== "RECEIVED" || order.verificationStatus !== "PENDING") throw new AppError("PAYMENT_REPORT_NOT_AVAILABLE", "Este pedido no admite informar pago.", 409);
    if (order.paymentStatus === "REPORTED") { reused = true; return; }
    if (order.paymentStatus !== "PENDING") throw new AppError("PAYMENT_REPORT_NOT_AVAILABLE", "Este pedido no admite informar pago.", 409);
    const result = await tx.order.updateMany({ where: { id: order.id, status: "RECEIVED", paymentStatus: "PENDING", verificationStatus: "PENDING" }, data: { paymentStatus: "REPORTED", paymentReportedAt: new Date() } });
    if (result.count !== 1) throw new AppError("PAYMENT_REPORT_NOT_AVAILABLE", "Este pedido no admite informar pago.", 409);
    await tx.orderEvent.create({ data: { orderId: order.id, fromStatus: order.status, toStatus: order.status, reason: "Pago informado por el cliente", kind: "PAYMENT_REPORTED" } });
  });
  return { reused };
}

export async function transitionOrder(input: unknown, actorId: string, onStage?: (stage: "before-batch" | "batch" | "after-commit") => void) {
  onStage?.("before-batch");
  const parsed = transitionOrderInputSchema.parse(input);
  const current = await db.order.findUnique({ where: { id: parsed.orderId } });
    if (!current) throw new AppError("ORDER_NOT_FOUND", "Pedido no encontrado.", 404);

    try {
      assertValidTransition(current.status, parsed.toStatus);
  } catch {
      throw new AppError("INVALID_ORDER_TRANSITION", "El pedido no puede pasar a ese estado.", 409);
    }

  const confirming = parsed.toStatus === "CONFIRMED";
  const isDelivery = current.fulfillment === "DELIVERY";
  if (confirming && isDelivery && !canConfirmDelivery(current.paymentStatus)) throw new AppError("PAYMENT_REQUIRED", "Confirmá el pago y el pedido con la acción operativa correspondiente.", 409);
  const transitionNow = new Date();
  const verificationStatus = confirming ? "VERIFIED" : null;
  const verificationResolvedAt = confirming ? transitionNow.toISOString() : null;
  const paymentStatus = confirming && isDelivery && parsed.confirmPayment ? "CONFIRMED" : null;
  const paymentConfirmedAt = paymentStatus ? transitionNow.toISOString() : null;

  if (isD1Runtime) {
    const { transitionD1Order } = await import("@/modules/orders/d1-atomic.worker");
    const data = transitionOrderData(parsed.toStatus, parsed.reason);
    try {
      onStage?.("batch");
      await transitionD1Order({ orderId: parsed.orderId, fromStatus: current.status, toStatus: parsed.toStatus, reason: parsed.reason ?? null, actorId, cancellationReason: data.cancellationReason ?? null, confirmedAt: data.confirmedAt?.toISOString() ?? null, closedAt: data.closedAt?.toISOString() ?? null, verificationStatus, verificationResolvedAt, paymentStatus, paymentConfirmedAt, requireConfirmedPayment: confirming && isDelivery });
    } catch (error) {
      if (error instanceof Error && (["D1_ORDER_CHANGED", "D1_BATCH_FAILED"].includes(error.message) || /OrderEvent\.sequence|SQLITE_BUSY|database is locked/i.test(error.message))) throw new AppError("ORDER_CHANGED", "El pedido cambió mientras lo actualizabas. Recargá e intentá de nuevo.", 409);
      throw error;
    }
    onStage?.("after-commit");
    const order = await db.order.findUniqueOrThrow({ where: { id: parsed.orderId }, include: { lines: true, events: { orderBy: { createdAt: "asc" } } } });
    const event = latestEventFromOrder(order.events);
    return { order, event };
  }
  return db.$transaction(async (tx: { order: typeof db.order; orderEvent: typeof db.orderEvent; $executeRaw: typeof db.$executeRaw }) => {
    const txCurrent = await tx.order.findUnique({ where: { id: parsed.orderId } });
    if (!txCurrent) throw new AppError("ORDER_NOT_FOUND", "Pedido no encontrado.", 404);
      const result = await tx.order.updateMany({
      where: { id: parsed.orderId, status: txCurrent.status, paymentStatus: parsed.toStatus === "CONFIRMED" && txCurrent.fulfillment === "DELIVERY" ? "CONFIRMED" : undefined },
      data: { ...transitionOrderData(parsed.toStatus, parsed.reason), verificationStatus: verificationStatus ?? undefined, verificationResolvedAt: verificationResolvedAt ?? undefined, paymentStatus: paymentStatus ?? undefined, paymentConfirmedAt: paymentConfirmedAt ?? undefined, updatedById: actorId },
    });
    if (result.count !== 1) throw new AppError("ORDER_CHANGED", "El pedido cambió mientras lo actualizabas. Recargá e intentá de nuevo.", 409);

      const event = await tx.orderEvent.create({ data: { orderId: parsed.orderId, fromStatus: txCurrent.status, toStatus: parsed.toStatus, reason: parsed.reason ?? null, actorId, kind: "STATUS_TRANSITION" } });
    await publishOrderEvent(tx, event);
    const order = await tx.order.findUniqueOrThrow({ where: { id: parsed.orderId }, include: { lines: true, events: { orderBy: { createdAt: "asc" } } } });
    return { order, event };
  });
}

export async function applyOrderWorkflowAction(input: unknown, actorId: string) {
  const parsed = orderWorkflowActionSchema.parse(input);
  const current = await db.order.findUnique({ where: { id: parsed.orderId } });
  if (!current) throw new AppError("ORDER_NOT_FOUND", "Pedido no encontrado.", 404);
  if (parsed.action === "CONFIRM_PAYMENT_AND_ORDER" && (current.fulfillment !== "DELIVERY" || current.status !== "RECEIVED" || current.verificationStatus !== "PENDING" || !["PENDING", "REPORTED"].includes(current.paymentStatus))) throw new AppError("DELIVERY_CONFIRMATION_NOT_AVAILABLE", "Este delivery no admite confirmar pago y pedido.", 409);
  if (parsed.action === "EXPIRE_PENDING" && (current.status !== "RECEIVED" || current.verificationStatus !== "PENDING")) throw new AppError("ORDER_NOT_PENDING", "El pedido ya no está pendiente.", 409);
  if (parsed.action === "MARK_NO_SHOW" && (current.fulfillment !== "PICKUP" || !["READY", "DELIVERED"].includes(current.status) || current.noShowAt)) throw new AppError("NO_SHOW_NOT_AVAILABLE", "Este pedido no admite no-show.", 409);
  if (parsed.action === "REPORT_PAYMENT" && (current.status !== "RECEIVED" || current.fulfillment !== "DELIVERY" || current.paymentStatus !== "PENDING")) throw new AppError("PAYMENT_REPORT_NOT_AVAILABLE", "Este pedido no admite informar pago.", 409);
  if (parsed.action === "REJECT_PAYMENT" && (current.status !== "RECEIVED" || current.fulfillment !== "DELIVERY" || !["PENDING", "REPORTED"].includes(current.paymentStatus))) throw new AppError("PAYMENT_REJECT_NOT_AVAILABLE", "Este pedido no admite rechazar pago.", 409);
  if (parsed.action === "REQUIRE_REFUND" && (current.fulfillment !== "DELIVERY" || current.paymentStatus !== "CONFIRMED" || current.status !== "CANCELLED" || current.refundStatus !== "NOT_REQUIRED")) throw new AppError("REFUND_NOT_AVAILABLE", "Este pedido no admite solicitar devolución.", 409);
  if (parsed.action === "MARK_REFUNDED" && current.refundStatus !== "REQUIRED") throw new AppError("REFUND_NOT_REQUIRED", "No hay una devolución pendiente.", 409);
  const reason = parsed.action === "CONFIRM_PAYMENT_AND_ORDER" ? "Pago verificado y pedido confirmado" : parsed.action === "EXPIRE_PENDING" ? "Cierre de jornada: intención pendiente" : parsed.action === "MARK_NO_SHOW" ? "No-show registrado" : parsed.action === "REPORT_PAYMENT" ? "Pago informado para verificación" : parsed.action === "REJECT_PAYMENT" ? "Pago rechazado" : parsed.action === "REQUIRE_REFUND" ? "Devolución manual requerida" : "Devolución manual realizada";
  const refundStatus = parsed.action === "REQUIRE_REFUND" ? "REQUIRED" : parsed.action === "MARK_REFUNDED" ? "REFUNDED" : undefined;
  if (isD1Runtime) {
    const { applyD1WorkflowAction } = await import("@/modules/orders/d1-atomic.worker");
    try {
      await applyD1WorkflowAction({ orderId: parsed.orderId, action: parsed.action, actorId, fromStatus: current.status, refundStatus, reason });
    } catch (error) {
      if (error instanceof Error && error.message === "D1_WORKFLOW_ACTION_REJECTED") {
        throw new AppError("ORDER_ACTION_CHANGED", "El pedido cambió mientras aplicabas la acción.", 409);
      }
      throw error;
    }
  } else {
    await db.$transaction(async (tx: { order: typeof db.order; orderEvent: typeof db.orderEvent }) => {
      const now = new Date();
      const data = parsed.action === "CONFIRM_PAYMENT_AND_ORDER" ? { status: "CONFIRMED" as const, verificationStatus: "VERIFIED" as const, verificationResolvedAt: now, paymentStatus: "CONFIRMED" as const, paymentConfirmedAt: now, confirmedAt: now } : parsed.action === "EXPIRE_PENDING" ? { status: "CANCELLED" as const, verificationStatus: "EXPIRED" as const, verificationResolvedAt: now, closedAt: now } : parsed.action === "MARK_NO_SHOW" ? { noShowAt: now } : parsed.action === "REPORT_PAYMENT" || parsed.action === "REJECT_PAYMENT" ? { paymentStatus: parsed.action === "REPORT_PAYMENT" ? "REPORTED" as const : "REJECTED" as const, paymentReportedAt: now } : { refundStatus, refundRequiredAt: parsed.action === "REQUIRE_REFUND" ? now : undefined, refundedAt: parsed.action === "MARK_REFUNDED" ? now : undefined };
      const result = await tx.order.updateMany({ where: { id: parsed.orderId, status: current.status, fulfillment: ["MARK_NO_SHOW", "CONFIRM_PAYMENT_AND_ORDER"].includes(parsed.action) ? parsed.action === "MARK_NO_SHOW" ? "PICKUP" : "DELIVERY" : undefined, noShowAt: parsed.action === "MARK_NO_SHOW" ? null : undefined, verificationStatus: ["EXPIRE_PENDING", "CONFIRM_PAYMENT_AND_ORDER"].includes(parsed.action) ? "PENDING" : undefined, paymentStatus: parsed.action === "CONFIRM_PAYMENT_AND_ORDER" ? { in: ["PENDING", "REPORTED"] } : parsed.action === "REPORT_PAYMENT" ? "PENDING" : parsed.action === "REJECT_PAYMENT" ? { in: ["PENDING", "REPORTED"] } : undefined, refundStatus: parsed.action === "REQUIRE_REFUND" ? "NOT_REQUIRED" : parsed.action === "MARK_REFUNDED" ? "REQUIRED" : undefined }, data: { ...data, updatedById: actorId } });
      if (result.count !== 1) throw new AppError("ORDER_ACTION_CHANGED", "El pedido cambió mientras aplicabas la acción.", 409);
      await tx.orderEvent.create({ data: { orderId: parsed.orderId, fromStatus: current.status, toStatus: parsed.action === "EXPIRE_PENDING" ? "CANCELLED" : current.status, actorId, reason, kind: workflowActionEventKind(parsed.action) } });
    });
  }
  return db.order.findUniqueOrThrow({ where: { id: parsed.orderId }, include: { lines: true, events: { orderBy: { createdAt: "asc" } } } });
}
