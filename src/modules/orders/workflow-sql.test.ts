import { DatabaseSync } from "node:sqlite";
import type { D1Database } from "@cloudflare/workers-types";
import { describe, expect, it } from "vitest";
import { applyD1WorkflowActionWith } from "./d1-atomic";

// Run the actual prepared statements on one connection so changes() sees
// the preceding update, including the no-op case an aggregate can mask.
function fixture() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE "Order" (id TEXT PRIMARY KEY, status TEXT, fulfillment TEXT,
      verificationStatus TEXT, paymentStatus TEXT, verificationResolvedAt TEXT,
      paymentConfirmedAt TEXT, confirmedAt TEXT, updatedById TEXT, updatedAt TEXT,
      closedAt TEXT, paymentReportedAt TEXT);
    CREATE TABLE OrderEvent (id TEXT, sequence INTEGER UNIQUE, orderId TEXT,
      fromStatus TEXT, toStatus TEXT, reason TEXT, kind TEXT, createdAt TEXT, actorId TEXT);
    INSERT INTO "Order" (id,status,fulfillment,verificationStatus,paymentStatus)
      VALUES ('o','RECEIVED','DELIVERY','PENDING','PENDING');
  `);
  const adapter = {
    prepare: (sql: string) => ({
      bind: (...values: string[]) => () => db.prepare(sql).run(...values),
    }),
    batch: async (statements: Array<() => { changes: number }>) =>
      statements.map(run => ({ success: true, meta: run() })),
  } as unknown as D1Database;
  const confirm = () => applyD1WorkflowActionWith(adapter, {
    orderId: "o", fromStatus: "RECEIVED", action: "CONFIRM_PAYMENT_AND_ORDER",
    actorId: "operator", reason: "confirmed",
  });
  return { db, confirm };
}

describe("conditional workflow audit events", () => {
  it.each([false, true])("skips a stale update with existing event = %s", async (existing) => {
    const { db, confirm } = fixture();
    try {
      if (existing) await confirm();
      else db.exec(`UPDATE "Order" SET status='CANCELLED'`);
      await expect(confirm()).rejects.toThrow("D1_WORKFLOW_ACTION_REJECTED");
      expect(db.prepare("SELECT sequence, actorId, kind FROM OrderEvent").all()).toEqual(
        existing ? [{ sequence: 1, actorId: "operator", kind: "PAYMENT_AND_ORDER_CONFIRMED" }] : [],
      );
    } finally { db.close(); }
  });
});
