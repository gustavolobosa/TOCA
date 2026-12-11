"use client";

import { useSearchParams } from "next/navigation";
import { FloorPanel } from "@/app/panel/plano/floor-panel";
import type { FloorDrawing, FloorTag } from "@/app/panel/plano/types";
import { ActivityClientFilter } from "./activity-client-filter";
import { Icon } from "./icon";
import { useMemo, useRef, useState } from "react";
import { addDay, emptyBucket, inclusiveDays, sumDays, type DayBucket } from "@/lib/activity-distribution";
import { ActivityRangePicker, type ActivityRange } from "./activity-range-picker";
import { ActivityGraphs } from "./activity-graphs";
import styles from "./traffic-chart.module.css";

const count = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("es-CL", { notation: "compact", maximumFractionDigits: 1 });
const monthLabel = new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric", timeZone: "UTC" });
const dayLabel = new Intl.DateTimeFormat("es-CL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const dateOf = (date: string) => new Date(`${date}T12:00:00Z`);
const openings = (n: number) => `${count.format(n)} ${n === 1 ? "apertura" : "aperturas"}`;

function TagList({ tags }: { tags: { id: number; name: string; uses: number }[] }) {
  return <ul className={styles.tagList}>{tags.map(tag =>
    <li key={tag.id}><span>{tag.name}</span><strong>{count.format(tag.uses)}</strong></li>
  )}</ul>;
}

type ActivityClient = { id: string; name: string; linkCount: number; records: Record<string, DayBucket>; tags: FloorTag[]; drawing: FloorDrawing | null };
type Props = {
  context: string; today: string; siteUrl: string; names: Record<number, string>;
  clients: ActivityClient[]; isAdmin: boolean; initialOwner: string | null;
  clicksError: boolean; error: boolean; floorError: boolean;
};

export function TrafficChart({ context, today, siteUrl, names, clients, isAdmin, initialOwner, error, clicksError, floorError }: Props) {
  const [selected, setSelected] = useState<Set<string> | null>(() => initialOwner ? new Set([initialOwner]) : null);
  const visible = useMemo(() => !selected ? clients : clients.filter(c => selected.has(c.id)), [clients, selected]);
  const records = useMemo(() => {
    if (visible.length === 1) return visible[0].records;
    const combined: Record<string, DayBucket> = {};
    for (const client of visible) {
      for (const [date, bucket] of Object.entries(client.records)) addDay(combined[date] ??= emptyBucket(), bucket);
    }
    return combined;
  }, [visible]);
  const firstDate = useMemo(() => Object.keys(records).filter(day => records[day].total > 0).sort()[0], [records]);
  const linkCount = visible.reduce((n, client) => n + client.linkCount, 0);
  const noClients = isAdmin && !visible.length;
  const floors = visible.filter(client => visible.length === 1 || client.linkCount || client.tags.length || client.drawing?.shapes.length);
  const currentMonth = today.slice(0, 7);
  const month = useSearchParams().get("mes") ?? currentMonth;
  const first = dateOf(month + "-01");
  const length = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const days = Array.from({ length }, (_, i) => {
    const date = month + "-" + String(i + 1).padStart(2, "0");
    return { date, total: records[date]?.total ?? 0 };
  });
  const total = days.reduce((n, day) => n + day.total, 0);
  const active = new Set(days.flatMap(day => Object.keys(records[day.date]?.tags ?? {}))).size;
  function showMonth(target: string) {
    if (target === month) return;
    const url = new URL(window.location.href);
    if (target === currentMonth) url.searchParams.delete("mes");
    else url.searchParams.set("mes", target);
    window.history.pushState(null, "", url);
  }
  function changeMonth(offset: number) {
    const next = dateOf(month + "-01");
    next.setUTCMonth(next.getUTCMonth() + offset);
    showMonth(next.toISOString().slice(0, 7));
  }
  const [range, setRange] = useState<ActivityRange | null>(null);
  const [dates, setDates] = useState<string[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const selectionSize = range ? inclusiveDays(range.start, range.end) : dates.length;
  const exact = selectionSize === 1;
  const divisor = selectionSize || (firstDate ? inclusiveDays(firstDate, today) : 1);
  const sum = useMemo(() => {
    const keys = range ? Object.keys(records).filter(date => date >= range.start && date <= range.end)
      : dates.length ? dates : Object.keys(records);
    return sumDays(records, keys);
  }, [records, dates, range]);
  const average = sum.total / divisor;
  const tags = Object.entries(sum.tags).map(([id, n]) => ({ id: Number(id), name: names[Number(id)], uses: n / divisor }))
    .sort((a,b) => b.uses - a.uses || a.name.localeCompare(b.name, "es"));
  const selectedLabel = range ? dayLabel.formatRange(dateOf(range.start), dateOf(range.end))
    : exact ? dayLabel.format(dateOf(dates[0])) : dates.length ? `Promedio de ${dates.length} días` : "Promedio histórico";
  function toggle(day: string) {
    setRange(null);
    setDates(current => current.includes(day) ? current.filter(d => d !== day) : [...current, day]);
  }
  const peak = Math.max(1, ...days.map(day => day.total));
  const offset = (dateOf(days[0].date).getUTCDay() + 6) % 7;
  const period = monthLabel.format(dateOf(`${month}-01`));


  return <section id="trafico" aria-labelledby="traffic-title">
    <header className={styles.heading}>
      <div><h1 id="traffic-title">Actividad</h1>{!isAdmin && <p>{context}</p>}</div>
      {isAdmin && <ActivityClientFilter clients={clients} selected={selected} onChange={setSelected}/>}

    </header>
    {noClients ? <p className="empty-state">{clients.length ? "Selecciona uno o más clientes para ver su actividad." : "Todavía no hay clientes."}</p> :
      error ? <p className="notice error" role="alert">No pudimos cargar las estadísticas del mes.</p> : <>
      <dl className={styles.metrics} aria-label={`Actividad de ${period}`}>
        <div><dt>Aperturas del mes</dt><dd>{count.format(total)}</dd></div>
        <div><dt>NFC con actividad</dt><dd>{count.format(active)} <small>de {count.format(linkCount)}</small></dd></div>
      </dl>
      <div className={styles.report}>
        <div className={styles.toolbar}>
          <nav className={styles.period} aria-label="Cambiar mes">
            <button type="button" aria-label="Mes anterior" disabled={month <= "1000-01"} onClick={() => changeMonth(-1)}><Icon name="chevron" /></button>
            <strong aria-live="polite">{period}</strong>
            <button type="button" aria-label="Mes siguiente" disabled={month >= currentMonth} onClick={() => changeMonth(1)}><Icon name="chevron" /></button>
          </nav>
          <ActivityRangePicker month={month} today={today} value={range} onApply={next => {
            setDates([]); setRange(next); showMonth(next.end.slice(0, 7));
          }}/>
          <button className={styles.clearSelection} type="button" disabled={!selectionSize} onClick={() => {setDates([]); setRange(null);}}>
            <span aria-hidden="true">×</span> Limpiar selección
          </button>
        </div>
        <div className={styles.legend}>Menos <span aria-hidden="true">{[1, 2, 3, 4, 5].map(level => <i key={level} data-level={level} />)}</span> Más aperturas</div>
        <div className={styles.calendar} role="group" aria-label={`Aperturas por día en ${period}`}>
          {weekdays.map(label => <span className={styles.weekday} key={label}>{label}</span>)}
          {days.map((item, i) => {
            const future = item.date > today;
            return <button type="button" className={styles.day} key={item.date} disabled={future}
              style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
              data-level={Math.ceil(5 * item.total / peak)} aria-pressed={range ? item.date >= range.start && item.date <= range.end : dates.includes(item.date)}
              aria-label={`${dayLabel.format(dateOf(item.date))}, ${future ? "día futuro" : openings(item.total)}`}
              onClick={() => toggle(item.date)}>
              <span>{i + 1}</span>{!future && <b>{item.total < 1000 ? count.format(item.total) : compact.format(item.total)}</b>}
            </button>;
          })}
        </div>
        <aside className={styles.detail} aria-label="Detalle de la selección">
          <div className={styles.daySummary} aria-live="polite" aria-atomic="true">
            <h3>{selectedLabel}</h3><p><strong>{count.format(average)}</strong> {average === 1 ? "apertura" : "aperturas"}{!exact && " por día"}</p>
          </div>
          <button type="button" className={styles.breakdownButton} disabled={!tags.length} aria-haspopup="dialog"
            onClick={() => dialog.current?.showModal()}>{tags.length ? "Ver por NFC" : "Sin actividad"}</button>
          <div className={styles.desktopTags}>{tags.length ? <>
            <TagList tags={tags.slice(0, 4)} />
            {tags.length > 4 && <details key={range ? range.start + range.end : dates.join(",")}><summary>Ver {tags.length - 4} más</summary><TagList tags={tags.slice(4)} /></details>}
          </> : <p>Sin aperturas registradas.</p>}</div>
        </aside>
      </div>
      <dialog className={styles.dialog} ref={dialog} aria-labelledby="daily-breakdown-title">
        <header><h2 id="daily-breakdown-title">{selectedLabel}</h2><form method="dialog"><button>Cerrar</button></form></header>
        <p>{openings(average)}{!exact && " por día"} por NFC</p><TagList tags={tags} />
      </dialog>
      <ActivityGraphs clicksError={clicksError} sum={sum} divisor={divisor} exact={exact}/>
    </>}
    {!noClients && <div id="plano">
      {floors.map(client => <FloorPanel key={client.id} owner={client.id} name={client.name} siteUrl={siteUrl}
        tags={client.tags} drawing={client.drawing} loadError={floorError} usage={error ? null : sum.tags} period={selectedLabel}/>)}
      {!floors.length && <p className="empty-state">{floorError ? "No pudimos cargar los planos." : "Los clientes seleccionados todavía no tienen NFC."}</p>}
    </div>}
  </section>;
}
