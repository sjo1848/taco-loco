"use client";

import { readCustomerSessionGeneration, type TrackingReference } from "@/modules/orders/tracking-resume";

// The message may contain a delivery address. Pass it once between client
// routes in this document only, never through storage or the tracking URL.
type Handoff = { reference: TrackingReference; href: string };
let pending: Handoff | undefined;

export function prepareMessageReturn(reference: TrackingReference, href: string) {
  const handoff = { reference, href };
  pending = handoff;
  window.setTimeout(() => { if (pending === handoff) pending = undefined; }, 30_000);
}

export function takeMessageReturn() {
  const handoff = pending;
  pending = undefined;
  if (!handoff || handoff.reference.path !== window.location.pathname ||
      (handoff.reference.sessionGeneration ?? null) !== readCustomerSessionGeneration()) return null;
  return handoff.href;
}
