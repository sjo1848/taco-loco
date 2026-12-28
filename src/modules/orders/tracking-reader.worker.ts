import { env } from "cloudflare:workers";
import type { PublicOrderRecord } from "@/modules/orders/public-tracking";

type Timestamp = string | number;
type Order = Omit<PublicOrderRecord, "lines" | "events" | "createdAt" | "updatedAt"> & {
  customerId: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
};
type Line = { productName: string; quantity: number; modifiersSnapshot: string | null };
type Event = { sequence: string; kind: string; toStatus: string; createdAt: Timestamp };

// Parallel guest lookups must not depend on a shared Prisma request queue.
// Read one consistent snapshot, including the events that define the public cursor.
export async function readTrackingOrder(token: string) {
  const db = env.DB;
  const [orders, lines, events] = await db.batch<Order | Line | Event>([
    db.prepare(`SELECT orderNumber, customerId, fulfillment, status, verificationStatus,
      paymentStatus, refundStatus, totalAmount, deliveryFeeAmount, createdAt, updatedAt
      FROM "Order" WHERE publicTrackingToken = ?`).bind(token),
    db.prepare(`SELECT productName, quantity, modifiersSnapshot FROM OrderLine
      WHERE orderId = (SELECT id FROM "Order" WHERE publicTrackingToken = ?)`).bind(token),
    db.prepare(`SELECT CAST(sequence AS TEXT) AS sequence, kind, toStatus, createdAt
      FROM OrderEvent WHERE orderId = (SELECT id FROM "Order" WHERE publicTrackingToken = ?)
      ORDER BY OrderEvent.sequence ASC`).bind(token),
  ]);
  const order = orders.results[0] as Order | undefined;
  if (!order) return null;
  return {
    ...order,
    createdAt: new Date(order.createdAt),
    updatedAt: new Date(order.updatedAt),
    lines: (lines.results as Line[]).map(line => ({
      ...line,
      modifiersSnapshot: line.modifiersSnapshot === null ? null : JSON.parse(line.modifiersSnapshot),
    })),
    events: (events.results as Event[]).map(event => ({
      ...event,
      sequence: BigInt(event.sequence),
      createdAt: new Date(event.createdAt),
    })),
  };
}
