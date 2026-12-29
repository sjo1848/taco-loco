import { describe, expect, it } from "vitest";
import { formatAdminOrderDate, formatCustomerOrderDate, formatTrackingTime } from "./order-time";

describe("order timestamps in Buenos Aires", () => {
  it("distinguishes morning from evening on both sides of the handoff", () => {
    const morning = "2026-12-28T10:04:32.392Z";
    const evening = "2026-12-28T22:04:32.392Z";
    expect(formatAdminOrderDate(morning)).toContain("07:04:32");
    expect(formatAdminOrderDate(new Date(evening))).toContain("19:04:32");
    expect(formatAdminOrderDate(evening)).toBe(formatAdminOrderDate(new Date(evening)));
    expect(formatCustomerOrderDate(evening)).toContain("19:04");
    expect(formatTrackingTime(morning)).toBe("07:04");
    expect(formatTrackingTime(evening)).toBe("19:04");
  });

  it("shows the local date and 00 hours when the business day changes", () => {
    const before = "2027-01-01T02:59:59.999Z";
    const midnight = "2027-01-01T03:00:00.000Z";
    expect(formatAdminOrderDate(before)).toMatch(/31\/12\/2026.*23:59:59/);
    expect(formatAdminOrderDate(midnight)).toMatch(/01\/01\/2027.*00:00:00/);
    expect(formatCustomerOrderDate(before)).toMatch(/2026.*23:59/);
    expect(formatCustomerOrderDate(midnight)).toMatch(/2027.*00:00/);
    expect(formatTrackingTime(midnight)).toBe("00:00");
  });
});
