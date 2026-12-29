import { BUSINESS_TIME_ZONE } from "./business-day";

// The detail page renders in a Worker. The lists render on operator devices.
// Both must use the same day as the order filters, including at midnight.
const clock = { timeZone: BUSINESS_TIME_ZONE, hourCycle: "h23" } as const;
const adminDate = new Intl.DateTimeFormat("es-AR", {
  ...clock, day: "2-digit", month: "2-digit", year: "numeric",
  hour: "2-digit", minute: "2-digit", second: "2-digit",
});
const customerDate = new Intl.DateTimeFormat("es-AR", { ...clock, dateStyle: "medium", timeStyle: "short" });
const eventTime = new Intl.DateTimeFormat("es-AR", { ...clock, hour: "2-digit", minute: "2-digit" });

export function formatAdminOrderDate(value: string | Date) {
  return adminDate.format(new Date(value));
}

export function formatCustomerOrderDate(value: string) {
  return customerDate.format(new Date(value));
}

export function formatTrackingTime(value: string) {
  return eventTime.format(new Date(value));
}
