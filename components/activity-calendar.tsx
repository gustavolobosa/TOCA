import type { DayBucket } from "@/lib/activity-distribution";
import type { ActivityRange } from "./activity-range-picker";
import styles from "./traffic-chart.module.css";

const count = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("es-CL", { notation: "compact", maximumFractionDigits: 1 });
const monthLabel = new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric", timeZone: "UTC" });
const dayLabel = new Intl.DateTimeFormat("es-CL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const dateOf = (date: string) => new Date(`${date}T12:00:00Z`);
export const openings = (n: number) => `${count.format(n)} ${n === 1 ? "apertura" : "aperturas"}`;

export function monthDays(month: string, records: Record<string, DayBucket>) {
  const first = dateOf(month + "-01");
  const length = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return Array.from({ length }, (_, i) => {
    const date = month + "-" + String(i + 1).padStart(2, "0");
    return { date, total: records[date]?.total ?? 0 };
  });
}

type CalendarProps = {
  days: ReturnType<typeof monthDays>;
  today: string;
  dates: string[];
  range: ActivityRange | null;
  onToggle: (day: string) => void;
};

export function ActivityCalendar({ days, today, dates, range, onToggle }: CalendarProps) {
  const peak = Math.max(1, ...days.map(day => day.total));
  const offset = (dateOf(days[0].date).getUTCDay() + 6) % 7;
  const period = monthLabel.format(dateOf(days[0].date));
  return <>
    <div className={styles.legend}>Menos <span aria-hidden="true">{[1, 2, 3, 4, 5].map(level => <i key={level} data-level={level} />)}</span> Más aperturas</div>
    <div className={styles.calendar} role="group" aria-label={`Aperturas por día en ${period}`}>
      {weekdays.map(label => <span className={styles.weekday} key={label}>{label}</span>)}
      {days.map((item, i) => {
        const future = item.date > today;
        return <button type="button" className={styles.day} key={item.date} disabled={future}
          style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
          data-level={Math.ceil(5 * item.total / peak)} aria-pressed={range ? item.date >= range.start && item.date <= range.end : dates.includes(item.date)}
          aria-label={`${dayLabel.format(dateOf(item.date))}, ${future ? "día futuro" : openings(item.total)}`}
          onClick={() => onToggle(item.date)}>
          <span>{i + 1}</span>{!future && <b>{item.total < 1000 ? count.format(item.total) : compact.format(item.total)}</b>}
        </button>;
      })}
    </div>
  </>;
}
