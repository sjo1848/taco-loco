// Invoked by qa-local-customer-workflows.sh on a disposable local D1.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const url = new URL(process.env.TACO_QA_LOCAL_URL);
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.protocol, "http:");
const base = url.origin;
const state = process.env.TACO_QA_LOCAL_STATE;
assert(state?.startsWith("/tmp/"));
const seed = process.env.TACO_QA_LOGIN_SEED;
assert(seed);
const sessions = new Map();
const cookie = n => sessions.get(n);
async function checkSession(n, expected) {
  const response = await fetch(base + "/api/auth/session", {
    headers: { cookie: cookie(n) }, signal: AbortSignal.timeout(12000),
  });
  assert.equal(response.status, expected);
  const session = await response.json();
  assert.equal(session.authenticated, expected === 200);
  if (session.authenticated) assert.equal(session.user.id, "qa-admin-" + n);
}
for (const n of [1, 2]) {
  const response = await fetch(base + "/api/auth/login", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(12000),
    headers: { origin: base, "content-type": "application/json" },
    body: JSON.stringify({ email: "admin-" + n + "@example.test", password: seed + "-" + n }),
  });
  assert.equal(response.status, 200);
  const session = response.headers.getSetCookie().find(value => value.startsWith("taco_loco_session="));
  assert(session && /;\s*HttpOnly/i.test(session));
  sessions.set(n, session.split(";")[0]);
  await checkSession(n, 200);
}
assert(cookie(1) !== cookie(2));
console.log("PASS independent operator logins and session identities");
const admin = "/api/admin/orders";

async function request(path, body, status = 200, operator = 1) {
  const response = await fetch(base + path, {
    signal: AbortSignal.timeout(12000),
    method: !body ? "GET" : path === "/api/orders/intents" ? "POST" : "PATCH",
    headers: { origin: base, cookie: cookie(operator), "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status, status, path + " " + (data.code ?? response.status));
  return data;
}

async function create() {
  const payload = {
    clientReference: randomUUID(), fulfillment: "DELIVERY", deliveryAddress: "QA 123",
    transferHolderName: "QA", lines: [{ productId: "acacacac-acac-4aca-8aca-acacacacacac",
      quantity: 1, modifiers: [{ group: "Salsa", option: "Picante" }] }],
  };
  const result = await request("/api/orders/intents", payload, 201);
  return admin + "/" + result.order.id;
}

const cancel = { toStatus: "CANCELLED", reason: "QA cancel" };
const first = await create();
await request(first, cancel);
for (const action of ["REPORT_PAYMENT","REJECT_PAYMENT","EXPIRE_PENDING","CONFIRM_PAYMENT_AND_ORDER"]) {
  await request(first, { action }, 409, 2);
}
const order = await request(first);
assert.deepEqual(order.events.map(e => e.kind), ["ORDER_CREATED","STATUS_TRANSITION"]);
assert.equal(order.cancellationReason, cancel.reason);
assert.equal(order.status, "CANCELLED");
const pending = await request(admin + "/attention?kind=verification");
assert(!pending.orders.some(o => o.id === order.id));
assert.equal(pending.counts.buckets.today, 0);

const paid = await create();
await request(paid, { action: "CONFIRM_PAYMENT_AND_ORDER" });
await request(paid, cancel);
await request(paid, { action: "REQUIRE_REFUND" });
const incidents = await request(admin + "/attention?kind=incidents");
assert.equal(incidents.counts.buckets.today, 1);
await request(paid, { action: "MARK_REFUNDED" });
assert.equal((await request(paid)).refundStatus, "REFUNDED");
console.log("PASS cancellation, immutable history, verification inbox, manual refund");

const third = await create();
await request(third, { action: "REPORT_PAYMENT" });
await request(third, { action: "CONFIRM_PAYMENT_AND_ORDER" });
for (const toStatus of ["IN_PREPARATION","READY","DELIVERED"]) await request(third, { toStatus });
const last = Number((await request(third)).events.at(-1).sequence);

async function* stream(cursor, operator, useHeader = false) {
  const controller = new AbortController();
  const headers = { cookie: cookie(operator), "accept-encoding": "identity" };
  if (useHeader) headers["last-event-id"] = String(cursor);
  const response = await fetch(base + admin + "/events?after=" + (useHeader ? 0 : cursor), {
    headers, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(35000)]),
  });
  assert.equal(response.status, 200);
  let buffer = "";
  try {
    for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
      buffer += chunk;
      const frames = buffer.split("\n\n");
      buffer = frames.pop();
      for (const frame of frames) {
        const event = frame.match(/^event: (.+)$/m)?.[1];
        if (!event) continue;
        yield { event, id: Number(frame.match(/^id: (\d+)$/m)?.[1]),
          data: JSON.parse(frame.match(/^data: (.+)$/m)[1]) };
      }
    }
  } finally { controller.abort(); }
}

async function expectEvent(reader, event, id) {
  const result = await reader.next();
  assert.equal(result.value?.event, event);
  if (id !== undefined) assert.equal(result.value.id, id);
  return result.value.data;
}
const partial = stream(0, 1);
await expectEvent(partial, "ready", 0);
for (let id = 1; id <= 5; id++) await expectEvent(partial, "order", id);
await partial.return();

const streams = [stream(5, 1), stream(5, 2, true)];
try {
  await Promise.all(streams.map(async reader => {
    await expectEvent(reader, "ready", 5);
    for (let id = 6; id <= last; id++) {
      const { order } = await expectEvent(reader, "order", id);
      assert.equal(order.lines[0].unitPriceAmount, 1200);
      assert.equal(order.lines[0].modifiersSnapshot[0].option, "Picante");
      assert(!("publicTrackingToken" in order));
    }
  }));
  const next = await create();
  for (const reader of streams) {
    const { order } = await expectEvent(reader, "order", last + 1);
    assert.equal(admin + "/" + order.id, next);
  }
  console.log("PASS interrupted SSE replay through", last, "and live update on two sessions");
  const logout = await fetch(base + "/api/auth/logout", {
    method: "POST", headers: { origin: base, cookie: cookie(2) },
  });
  assert.equal(logout.status, 200);
  await checkSession(2, 401);
  await checkSession(1, 200);
  await request(next, cancel);
  await expectEvent(streams[1], "session-expired");
  await expectEvent(streams[0], "order", last + 2);
  console.log("PASS revoked session receives no order, other operator stays live");
} finally { await Promise.all(streams.map(s => s.return())); }
const signedOut = await fetch(base + "/api/auth/logout", {
  method: "POST", headers: { origin: base, cookie: cookie(1) }, signal: AbortSignal.timeout(12000),
});
assert.equal(signedOut.status, 200);
await checkSession(1, 401);
console.log("PASS both logouts invalidate their sessions");
