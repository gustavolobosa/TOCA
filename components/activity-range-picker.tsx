"use client";

import { useRef, useState } from "react";
import { formatDay } from "@/lib/format";
import { Icon } from "./icon";
import styles from "./activity-range-picker.module.css";

export type ActivityRange = { start: string; end: string };
const monthFormat = new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric", timeZone: "UTC" });
const dateFormat = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dateOf = (iso: string) => new Date(iso + "T12:00:00Z");
const weekdays = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];

export function shiftMonth(month: string, by: number) {
  const d = dateOf(month + "-01");
  d.setUTCMonth(d.getUTCMonth() + by);
  return d.toISOString().slice(0, 7);
}

export function ActivityRangePicker({month, today, firstMonth = "1000-01", value, onApply}: {
  month: string; today: string; firstMonth?: string; value: ActivityRange | null; onApply: (range: ActivityRange) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [anchor, setAnchor] = useState(month);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [field, setField] = useState<"start" | "end">("start");
  const [hover, setHover] = useState("");
  function open() {
    setStart(value?.start ?? ""); setEnd(value?.end ?? ""); setField("start"); setHover("");
    setAnchor(value?.start.slice(0, 7) ?? month);
    dialog.current?.showModal();
  }
  function pick(iso: string) {
    setHover("");
    if (field === "start" || !start || iso < start) {
      setStart(iso); setEnd(""); setField("end");
    } else {
      setEnd(iso); setField("start");
    }
  }
  function calendar(m: string, secondary: boolean) {
    const first = dateOf(m + "-01");
    const offset = (first.getUTCDay() + 6) % 7;
    const length = new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    const last = field === "end" && hover >= start && hover ? hover : end;
    return <section className={secondary ? styles.second : undefined} key={m} aria-label={monthFormat.format(first)}>
      <h3>{monthFormat.format(first)}</h3>
      <div className={styles.grid} onPointerLeave={() => setHover("")}>
        {weekdays.map(w => <small key={w}>{w}</small>)}
        {Array.from({ length }, (_, i) => {
          const iso = m + "-" + String(i+1).padStart(2,"0");
          const endpoint = iso === start || iso === end;
          return <button key={iso} type="button" style={i === 0 ? {gridColumnStart: offset + 1} : undefined}
            disabled={iso > today} aria-label={formatDay(iso, true)} aria-pressed={!!start && (endpoint || (iso > start && iso < end))}
            data-edge={endpoint} data-between={!!start && iso > start && iso <= last}
            onPointerEnter={e => { if (e.pointerType === "mouse" && field === "end") setHover(iso); }}
            onClick={() => pick(iso)}>{i+1}</button>;
        })}
      </div>
    </section>;
  }
  return <>
    <button type="button" className={styles.trigger} aria-haspopup="dialog" onClick={open}>Rango de fechas</button>
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="range-title">
      <h2 id="range-title">Rango de fechas</h2>
      <div className={styles.fields}>
        <button type="button" aria-pressed={field === "start"} onClick={() => {setField("start"); setHover("");}}>
          <small>Desde</small>{start ? dateFormat.format(dateOf(start)) : "Fecha inicial"}</button>
        <button type="button" disabled={!start} aria-pressed={field === "end"} onClick={() => {setField("end"); setHover("");}}>
          <small>Hasta</small>{end ? dateFormat.format(dateOf(end)) : "Fecha final"}</button>
      </div>
      <div className={styles.months}>
        <button type="button" className={styles.prev} aria-label="Mes anterior del rango" disabled={anchor <= firstMonth} onClick={() => setAnchor(shiftMonth(anchor,-1))}><Icon name="chevron"/></button>
        <button type="button" className={styles.next} aria-label="Mes siguiente del rango" disabled={anchor >= today.slice(0,7)} onClick={() => setAnchor(shiftMonth(anchor,1))}><Icon name="chevron"/></button>
        {anchor > firstMonth && calendar(shiftMonth(anchor,-1), true)}{calendar(anchor, false)}
      </div>
      <footer><button type="button" onClick={() => dialog.current?.close()}>Cancelar</button>
        <button type="button" className={styles.apply} disabled={!start || !end} onClick={() => {onApply({start,end}); dialog.current?.close();}}>Aplicar rango</button></footer>
    </dialog>
  </>;
}
