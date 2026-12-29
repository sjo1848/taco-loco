import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prepareMessageReturn, takeMessageReturn } from "./whatsapp-handoff";

const reference = { path: "/pedido/" + "a".repeat(43), orderNumber: 42, createdAt: 1, sessionGeneration: "first" };
const href = "https://wa.me/123?text=example";

describe("WhatsApp message return", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("window", {
      location: { pathname: reference.path },
      localStorage: { getItem: () => "first" },
      setTimeout,
    });
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("offers the message once, only for the matching order", () => {
    prepareMessageReturn(reference, href);
    expect(takeMessageReturn()).toBe(href);
    expect(takeMessageReturn()).toBeNull();
    prepareMessageReturn({ ...reference, path: "/pedido/" + "b".repeat(43) }, href);
    expect(takeMessageReturn()).toBeNull();
  });

  it("discards the message on session change and after an interrupted navigation", () => {
    prepareMessageReturn({ ...reference, sessionGeneration: "other" }, href);
    expect(takeMessageReturn()).toBeNull();
    prepareMessageReturn(reference, href);
    vi.advanceTimersByTime(30_000);
    expect(takeMessageReturn()).toBeNull();
  });

  it("does not let an old timer discard a newer handoff", () => {
    prepareMessageReturn(reference, href);
    vi.advanceTimersByTime(20_000);
    prepareMessageReturn(reference, href + "2");
    vi.advanceTimersByTime(10_000);
    expect(takeMessageReturn()).toBe(href + "2");
  });
});
