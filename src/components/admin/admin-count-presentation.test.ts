import { afterEach, describe, expect, it, vi } from "vitest";
import { adminCountPresentation, createCountRequestGate, createLiveCountBatch } from "./admin-count-presentation";

describe("admin counts presentation", () => {
  it("never treats an unknown or failed count as zero, then recovers after retry", () => {
    const loading = adminCountPresentation(false, false, false, 0);
    expect(loading).toMatchObject({ available: false, attentionLabel: "Consultando pedidos", attentionCount: "—" });

    const failed = adminCountPresentation(false, true, false, 0);
    expect(failed).toMatchObject({ available: false, attentionLabel: "No pudimos comprobar los pedidos", attentionCount: "—" });

    const retrying = adminCountPresentation(false, false, false, 0);
    expect(retrying.available).toBe(false);

    const recovered = adminCountPresentation(true, false, false, 52);
    expect(recovered).toMatchObject({ available: true, attentionLabel: "Necesitan atención", attentionCount: "52" });
    expect(adminCountPresentation(true, false, false, 0).attentionLabel).toBe("Todo al día");
  });

  it("hides a stale count after a later failure or expired session", () => {
    expect(adminCountPresentation(true, true, false, 52).attentionCount).toBe("—");
    expect(adminCountPresentation(true, false, true, 52).attentionCount).toBe("—");
    expect(adminCountPresentation(true, false, true, 52).attentionLabel).toBe("Sesión vencida");
  });

  it("ignores a late count response or failure after a newer request starts", () => {
    const gate = createCountRequestGate();
    const oldRequest = gate.next();
    const retry = gate.next();
    expect(gate.isCurrent(oldRequest)).toBe(false);
    expect(gate.isCurrent(retry)).toBe(true);
    const reconcile = gate.next();
    expect(gate.isCurrent(retry)).toBe(false);
    expect(gate.isCurrent(reconcile)).toBe(true);
  });
});

describe("live count refresh", () => {
  afterEach(() => { vi.useRealTimers(); });

  it("groups replayed events without extending the window, then refreshes again for new events", () => {
    vi.useFakeTimers();
    const refresh = vi.fn();
    const batch = createLiveCountBatch(refresh);
    batch.schedule();
    vi.advanceTimersByTime(249);
    for (let i = 0; i < 99; i++) batch.schedule();
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    batch.schedule();
    vi.advanceTimersByTime(250);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("cancels only the departing board's pending refresh", () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const second = vi.fn();
    const departing = createLiveCountBatch(first);
    departing.schedule();
    createLiveCountBatch(second).schedule();
    departing.cancel();
    vi.runAllTimers();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
