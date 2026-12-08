"use client";

import Link from "next/link";
import { useState } from "react";
import type { CalendarDay, Journey } from "@/lib/traffic";
import styles from "./traffic-chart.module.css";

const count = new Intl.NumberFormat("es-CL");
const monthLabel = new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric", timeZone: "UTC" });
const dayLabel = new Intl.DateTimeFormat("es-CL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const dateOf = (date: string) => new Date(`${date}T12:00:00Z`);
const quantity = (n: number, singular: string, plural: string) => `${count.format(n)} ${n === 1 ? singular : plural}`;

function MonthlyCalendar({ days, today, selection, select }: {
  days: CalendarDay[]; today: string; selection: string; select: (date: string) => void;
}) {
  const latest = days.findLast(day => day.date <= today)!;
  const day = days.find(item => item.date === selection) ?? latest;
  const offset = (dateOf(days[0].date).getUTCDay() + 6) % 7;
  const peak = Math.max(1, ...days.map(item => item.total));
  const tagRows = day.tags.map(tag => <div className={styles.tagRow} key={tag.id}><span>{tag.name}</span><b>{count.format(tag.uses)}</b></div>);
  return <div className={styles.board}>
    <div>
      <div className={styles.calendar} role="group" aria-label="Usos por día">
        {weekdays.map(label => <span className={styles.weekday} key={label}>{label}</span>)}
        {days.map((item, index) => {
          const future = item.date > today;
          const value = quantity(item.total, "uso", "usos");
          return <button type="button" className={styles.day} key={item.date} disabled={future}
            style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
            data-level={Math.ceil(5 * item.total / peak)} aria-pressed={item.date === day.date}
            aria-label={`${dayLabel.format(dateOf(item.date))}, ${future ? "día futuro" : value}`} onClick={() => select(item.date)}>
            <span className={styles.date}>{index + 1}</span>{!future && <strong>{count.format(item.total)}</strong>}
          </button>;
        })}
      </div>
    </div>
    <aside className={styles.detail} aria-live="polite">
      <h3>{dayLabel.format(dateOf(day.date))}</h3>
      <p className={styles.figure}>{quantity(day.total, "uso", "usos")}</p>
      {tagRows.length > 0 ? <><span className={styles.caption}>Por etiqueta</span>{tagRows.slice(0, 4)}
        {tagRows.length > 4 && <details key={day.date}><summary>Ver {tagRows.length - 4} más</summary>{tagRows.slice(4)}</details>}</> :
        <p>Sin actividad registrada ese día.</p>}
    </aside>
  </div>;
}

function DestinationGraph({ data, selection, select }: { data: Journey; selection: string; select: (key: string) => void }) {
  const destinations = data.destinations;
  const active = destinations.find(item => item.key === selection) ?? destinations[0];
  const sources = [
    { field: "clicks" as const, name: "Página de opciones", total: data.options },
    { field: "direct" as const, name: "Enlace directo", total: data.direct },
  ].filter(source => source.total || destinations.some(item => item[source.field] > 0));
  if (!sources.length) return <p className="traffic-zero">Sin actividad registrada en este mes.</p>;
  // Cada nodo ocupa una fila de igual altura. Los extremos SVG comparten esos mismos centros.
  return <div className={styles.board}>
    <div>
      <div className={styles.flowHead}><span>Tipo de apertura</span><span>Destino</span></div>
      <div className={styles.flow}>
        <div className={styles.sources}>{sources.map(source => <div className={styles.source} key={source.field}>
          <span>{source.name}</span><strong>{count.format(source.total)}</strong><small>aperturas</small>
        </div>)}</div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.edges} aria-hidden="true">
          {sources.flatMap((source, i) => destinations.map((item, j) => {
            const volume = item[source.field];
            if (!volume) return null;
            const from = 100 * (i + 0.5) / sources.length;
            const to = 100 * (j + 0.5) / destinations.length;
            return <path key={`${i}-${j}`} d={`M0 ${from} C50 ${from} 50 ${to} 100 ${to}`}
              stroke={active === item ? "var(--blue)" : "#b1c6ef"} strokeWidth={1.5 + Math.min(6, Math.sqrt(volume) * 0.6)}
              fill="none" vectorEffect="non-scaling-stroke" />;
          }))}
        </svg>
        <div className={styles.targets}>{destinations.map(item => <button type="button" key={item.key}
          className={styles.target} aria-pressed={active === item} onClick={() => select(item.key)}>
          <b>{item.label}</b><small>{[item.clicks && quantity(item.clicks, "clic", "clics"),
            item.direct && quantity(item.direct, "apertura directa", "aperturas directas")].filter(Boolean).join(" · ")}</small>
        </button>)}</div>
      </div>
    </div>
    <aside className={styles.detail} aria-live="polite">{active ? <><h3>{active.label}</h3>
      {active.clicks > 0 && <div className={styles.breakdown}><b>{count.format(active.clicks)}</b>Clics desde la página de opciones</div>}
      {active.direct > 0 && <div className={styles.breakdown}><b>{count.format(active.direct)}</b>Aperturas desde un enlace directo</div>}
    </> : <p>Sin clics registrados en los botones.</p>}</aside>
  </div>;
}

type Props = {
  title: string; month: string; today: string; days: CalendarDay[]; total: number; active: number; linkCount: number;
  error: boolean; initialShowJourney: boolean; journey: Journey | null;
  previousHref: string | null; nextHref: string | null;
};

export function TrafficChart(props: Props) {
  const { month, today, days, title, error, total, active, linkCount, journey } = props;
  const [showJourney, setShowJourney] = useState(props.initialShowJourney);
  const [selectedDate, selectDate] = useState("");
  const [selectedDestination, selectDestination] = useState("");
  return <section className={styles.panel} id="trafico" aria-labelledby="traffic-title">
    <h1 id="traffic-title">{title}</h1>
    {!error && <dl className={styles.metrics} aria-label={`Actividad de ${monthLabel.format(dateOf(`${month}-01`))}`}>
      <div><dt>Usos del mes</dt><dd>{count.format(total)}</dd></div>
      <div><dt>NFC con visitas</dt><dd>{count.format(active)} <small>de {count.format(linkCount)}</small></dd></div>
    </dl>}
    <div className={styles.tabs} role="group" aria-label="Vistas de actividad">
      <button type="button" aria-pressed={!showJourney} onClick={() => setShowJourney(false)}>Ritmo del local</button>
      <button type="button" aria-pressed={showJourney} onClick={() => setShowJourney(true)}>Recorrido del visitante</button>
    </div>
    <div className={styles.period}><h2>{monthLabel.format(dateOf(`${month}-01`))}</h2>
      <nav aria-label="Cambiar mes">{[{ href: props.previousHref, label: "Mes anterior", icon: "‹" }, { href: props.nextHref, label: "Mes siguiente", icon: "›" }].map(item => item.href ?
        <Link key={item.label} href={item.href} scroll={false} prefetch={false} aria-label={item.label}>{item.icon}</Link> :
        <button key={item.label} type="button" disabled aria-label={item.label}>{item.icon}</button>)}</nav>
    </div>
    {error ? <p className="notice error" role="alert">No pudimos cargar las estadísticas del mes.</p> :
      showJourney ? journey ? <DestinationGraph data={journey} selection={selectedDestination} select={selectDestination} /> : <p className="notice error" role="alert">No pudimos cargar el recorrido del visitante. Vuelve a cargar la página.</p> :
      <MonthlyCalendar days={days} today={today} selection={selectedDate} select={selectDate} />}
  </section>;
}
