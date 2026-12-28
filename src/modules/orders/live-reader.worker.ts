import { env } from "cloudflare:workers";
import { AppError } from "@/lib/errors";

// A streaming request can be cancelled in the middle of a read. Keep its
// queries on the request's D1 binding, outside the shared Prisma request queue.
// Cast sequences to text across the D1 JS boundary to avoid number rounding.
type Snapshot = {
  id: string; orderNumber: number; status: string; fulfillment: string;
  verificationStatus: string; paymentStatus: string; refundStatus: string;
  source: string; customerName: string | null; customerPhone: string | null;
  totalAmount: number; createdAt: string | number;
};
type Line = {
  id: string; orderId: string; productId: string | null; productName: string;
  unitPriceAmount: number; quantity: number; modifiersSnapshot: string | null;
  note: string | null; createdAt: string | number;
};

export const liveReader = {
  async latestEventSequence() {
    const row = await env.DB.prepare('SELECT CAST(MAX(sequence) AS TEXT) AS seq FROM OrderEvent')
      .first<{ seq: string | null }>();
    return BigInt(row?.seq ?? "0");
  },

  async eventsAfter(sequence: bigint, take = 100) {
    const events = await env.DB.prepare(`
      SELECT CAST(sequence AS TEXT) AS seq, orderId FROM OrderEvent
      WHERE sequence > CAST(? AS INTEGER) ORDER BY sequence ASC LIMIT ?
    `).bind(sequence.toString(), take).all<{ seq: string; orderId: string }>();
    return events.results.map(({ seq, orderId }) => ({ sequence: BigInt(seq), orderId }));
  },

  async findForLiveEvent(id: string) {
    const [orders, lines] = await env.DB.batch<Snapshot | Line>([
      env.DB.prepare(`SELECT id, orderNumber, status, fulfillment, verificationStatus,
        paymentStatus, refundStatus, source, customerName, customerPhone, totalAmount, createdAt
        FROM "Order" WHERE id = ?`).bind(id),
      env.DB.prepare(`SELECT id, orderId, productId, productName, unitPriceAmount, quantity,
        modifiersSnapshot, note, createdAt FROM OrderLine WHERE orderId = ?`).bind(id),
    ]);
    const order = orders.results[0] as Snapshot | undefined;
    if (!order) throw new AppError("ORDER_NOT_FOUND", "Pedido no encontrado.", 404);
    return {
      ...order,
      createdAt: new Date(order.createdAt),
      lines: (lines.results as Line[]).map(line => ({
        ...line,
        modifiersSnapshot: line.modifiersSnapshot === null ? null : JSON.parse(line.modifiersSnapshot),
        createdAt: new Date(line.createdAt),
      })),
    };
  },
};
