"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { sumDays } from "@/lib/activity-distribution";
import { ActivityCalendar, monthDays } from "./activity-calendar";
import { activity, byStand, firstMonth, lastDay, stands } from "./activity-demo-data";
import { ActivityRangePicker, shiftMonth, type ActivityRange } from "./activity-range-picker";
import { Icon } from "./icon";
import chart from "./traffic-chart.module.css";
import styles from "./activity-demo.module.css";

const ActivityGraphs = dynamic(() => import("./activity-graphs").then(m => m.ActivityGraphs), {
  ssr: false,
  loading: () => <p role="status">Cargando gráficos…</p>,
});
const monthFormat = new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "UTC" });
const number = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 });
const lastMonth = lastDay.slice(0, 7);

export function ActivityDemo() {
  const [month, setMonth] = useState("2026-10");
  const [range, setRange] = useState<ActivityRange | null>(null);
  const [dates, setDates] = useState<string[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [showGraphs, setShowGraphs] = useState(false);
  const demo = useRef<HTMLDivElement>(null);

  // Carga la librería de gráficos solo al acercarse a la demostración.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setShowGraphs(true);
      observer.disconnect();
    }, { rootMargin: "500px" });
    observer.observe(demo.current!);
    return () => observer.disconnect();
  }, []);

  const days = monthDays(month, activity);
  const keys = range ? Object.keys(activity).filter(key => key >= range.start && key <= range.end)
    : dates.length ? dates : days.map(day => day.date);
  const period = monthFormat.format(new Date(month + "-01"));
  const label = keys.length === 1 ? shortDate.format(new Date(keys[0]))
    : range ? shortDate.formatRange(new Date(range.start), new Date(range.end))
    : dates.length ? `${dates.length} días seleccionados` : period;
  const sum = sumDays(activity, keys);
  const peakHour = sum.hours.indexOf(Math.max(...sum.hours));
  const peak = Math.max(...Object.values(sum.tags));
  const stand = stands.find(item => item.id === selected);
  const filtered = stand ? sumDays(byStand[stand.id], keys) : sum;

  function clearDates() {
    setRange(null);
    setDates([]);
  }

  function changeMonth(offset: number) {
    clearDates();
    setMonth(shiftMonth(month, offset));
  }

  return <div ref={demo} className={`${styles.demo} ${chart.preview}`}>
    <header className={styles.summary}>
      <div className={styles.business}>
        <Image src="/images/cafe-nube.webp" alt="" width={72} height={48} unoptimized />
        <div><h3>Actividad de Café Nube</h3><span>Datos de ejemplo</span></div>
      </div>
      <dl aria-live="polite" aria-atomic="true">
        <div><dt>Aperturas</dt><dd>{number.format(sum.total)}</dd></div>
        {keys.length === 1
          ? <div><dt>Hora punta</dt><dd>{String(peakHour).padStart(2, "0")}:00</dd></div>
          : <div><dt>Promedio diario</dt><dd>{number.format(sum.total / keys.length)}</dd></div>}
        <div><dt>NFC con actividad</dt><dd>{Object.keys(sum.tags).length} <small>de {stands.length}</small></dd></div>
      </dl>
    </header>
    <div className={styles.explore}>
      <div className={chart.report}>
        <div className={chart.toolbar}>
          <nav className={chart.period} aria-label="Cambiar mes de la demo">
            <button type="button" aria-label="Mes anterior" disabled={month === firstMonth} onClick={() => changeMonth(-1)}><Icon name="chevron" /></button>
            <strong aria-live="polite">{period}</strong>
            <button type="button" aria-label="Mes siguiente" disabled={month === lastMonth} onClick={() => changeMonth(1)}><Icon name="chevron" /></button>
          </nav>
          <ActivityRangePicker month={month} today={lastDay} firstMonth={firstMonth} value={range}
            onApply={next => { setDates([]); setRange(next); setMonth(next.end.slice(0, 7)); }} />
        </div>
        <ActivityCalendar days={days} today={lastDay} dates={dates} range={range} onToggle={date => {
          setRange(null);
          setDates(current => current.includes(date) ? current.filter(d => d !== date) : [...current, date]);
        }} />
        <button type="button" className={styles.clear} disabled={!range && !dates.length} onClick={clearDates}>Limpiar selección</button>
      </div>

      <section className={styles.floor} aria-labelledby="plano-demo">
        <header>
          <h3 id="plano-demo">Plano de NFC</h3>
          <span aria-live="polite">{label}</span>
        </header>
        <div className={styles.plan}>
          {stands.map(({ id, name, x, y }) => (
            <button key={id} type="button" style={{ left: x + "%", top: y + "%" }}
              aria-label={`${name}, ${sum.tags[id] ?? 0} aperturas`} aria-pressed={selected === id}
              data-level={Math.ceil(5 * (sum.tags[id] ?? 0) / peak)}
              onClick={() => setSelected(selected === id ? null : id)}>
              <Icon name="nfc" />{name}<strong>{number.format(sum.tags[id] ?? 0)}</strong>
            </button>
          ))}
        </div>
        <div className={styles.selection} aria-live="polite">
          {stand ? <>
            <span><b>{stand.name}</b> · {stand.destination} · {number.format(filtered.total * 100 / sum.total)}% del total</span>
            <button type="button" onClick={() => setSelected(null)}>Ver todos</button>
          </> : <span>Selecciona un NFC para filtrar los gráficos.</span>}
        </div>
      </section>
    </div>
    <div className={styles.charts}>
      {showGraphs && <ActivityGraphs sum={filtered} divisor={keys.length} exact={keys.length === 1}
        clicksError={false} scope={stand?.name ?? "Todos los NFC"} />}
    </div>
  </div>;
}
