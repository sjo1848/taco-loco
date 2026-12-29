import { Clock3 } from "lucide-react";
import type { WeeklyScheduleEntry } from "@/modules/settings/operating-context";

const days = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

export function MenuHours({ schedule }: { schedule: WeeklyScheduleEntry[] }) {
  if (!schedule.some(shift => shift.enabled)) return null;

  const ranges: { first: number; last: number; hours: string; overnight: boolean }[] = [];
  days.forEach((_, day) => {
    const shift = schedule.find(entry => entry.day === day);
    const hours = shift?.enabled ? `${shift.open}–${shift.close}` : "Cerrado";
    const previous = ranges.at(-1);
    if (previous?.hours === hours) previous.last = day;
    else ranges.push({ first: day, last: day, hours, overnight: !!shift?.enabled && shift.close < shift.open });
  });

  return <div className="menu-hours" role="group" aria-label="Horarios de atención">
    <Clock3 size={16} aria-hidden="true" />
    <ul>{ranges.map(({ first, last, hours, overnight }) => (
      <li key={first}>
        <b>{first === last ? days[first] : first === 0 && last === 6 ? "Todos los días" :
          days[first] + (last === first + 1 ? " y " : " a ") + days[last].toLowerCase()}</b>
        <span>{hours}{overnight && <span className="sr-only"> del día siguiente</span>}</span>
      </li>
    ))}</ul>
  </div>;
}
