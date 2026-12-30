import { weeklyScheduleSchema } from "@/modules/catalog/schemas";

export type WeeklyScheduleEntry = { day: number; enabled: boolean; open: string; close: string };
export type OperatingContext = { acceptingOrders: boolean; isOpen: boolean; status: "OPEN" | "PAUSED" | "CLOSED"; label: string; hasCustomMessage: boolean; detail: string; weeklySchedule: WeeklyScheduleEntry[] };

export const defaultWeeklySchedule: WeeklyScheduleEntry[] = Array.from({ length: 7 }, (_, day) => ({ day, enabled: false, open: "18:00", close: "23:30" }));

export function normalizeWeeklySchedule(value: unknown): WeeklyScheduleEntry[] {
  const parsed = weeklyScheduleSchema.safeParse(value);
  return parsed.success ? parsed.data : defaultWeeklySchedule;
}

function localDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Argentina/Buenos_Aires", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const weekday = parts.find((part) => part.type === "weekday")?.value ?? "Sun";
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekday);
  return { day: day < 0 ? 0 : day, time: `${parts.find((part) => part.type === "hour")?.value ?? "00"}:${parts.find((part) => part.type === "minute")?.value ?? "00"}` };
}

const weekdays = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

function nextOpening(schedule: WeeklyScheduleEntry[], local: ReturnType<typeof localDateParts>) {
  // Include the same weekday next week when it is the only enabled shift.
  for (let offset = 0; offset <= 7; offset++) {
    const day = (local.day + offset) % 7;
    const shift = schedule.find((entry) => entry.day === day);
    if (!shift?.enabled || (offset === 0 && shift.open <= local.time)) continue;
    const when = offset === 0 ? "hoy" : offset === 1 ? "mañana" : `el ${weekdays[day]}`;
    return `Abrimos ${when} a las ${shift.open}.`;
  }
  return "Podés consultar el menú.";
}

export function getOperatingContext(settings: { acceptingOrders: boolean; statusMessage: string | null; weeklySchedule: unknown }, now = new Date()): OperatingContext {
  const weeklySchedule = normalizeWeeklySchedule(settings.weeklySchedule);
  const hasAutomaticSchedule = weeklySchedule.some((entry) => entry.enabled);
  const local = localDateParts(now);
  const today = weeklySchedule.find((entry) => entry.day === local.day);
  const previousDay = weeklySchedule.find((entry) => entry.day === (local.day + 6) % 7);
  const withinToday = Boolean(today?.enabled && local.time >= today.open && (today.close < today.open || local.time <= today.close));
  const withinPreviousOvernight = Boolean(previousDay?.enabled && previousDay.close < previousDay.open && local.time <= previousDay.close);
  const withinSchedule = withinToday || withinPreviousOvernight;
  const isOpen = settings.acceptingOrders && (!hasAutomaticSchedule || withinSchedule);
  const status = !settings.acceptingOrders ? "PAUSED" : isOpen ? "OPEN" : "CLOSED";
  const closing = withinToday ? today?.close : withinPreviousOvernight ? previousDay?.close : undefined;
  const label = status === "PAUSED" ? "Pedidos pausados" : status === "CLOSED" ? "Fuera de horario"
    : closing ? `Abierto hasta las ${closing}` : "Estamos tomando pedidos";
  const detail = status === "OPEN" ? (settings.statusMessage || "Podés armar tu pedido y enviarlo por WhatsApp.") : status === "PAUSED" ? "No estamos tomando pedidos en este momento. Podés consultar el menú." : `No estamos tomando pedidos. ${nextOpening(weeklySchedule, local)}`;
  return { acceptingOrders: settings.acceptingOrders, isOpen, status, label, hasCustomMessage: Boolean(isOpen && settings.statusMessage), detail, weeklySchedule };
}
