"use client";

import { Fragment, useState } from "react";
import { CartesianGrid, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DayBucket } from "@/lib/activity-distribution";
import styles from "./traffic-chart.module.css";

const number = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 });
const colors = ["#D69B27", "#16846F", "#D46455", "var(--ink)", "#8557A0", "#697889"];
const knownColors = ["Reseña de Google", "WhatsApp", "Instagram", "Página de opciones", "Enlace genérico", "Sin clasificar"];
const tick = { fill: "var(--muted)", fontSize: 12 };
const hourLabel = (h: number) => String(h).padStart(2, "0") + ":00";

export function ActivityGraphs({ sum, divisor, exact, clicksError, scope }: {
  clicksError: boolean; sum: DayBucket; divisor: number; exact: boolean; scope?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const hours = sum.hours.map((v, h) => ({ hour: h, value: v / divisor }));
  const pie = Object.entries(sum.destinations).map(([key, value]) => {
    const name = key.slice(5);
    const known = knownColors.indexOf(name);
    const hash = Array.from(name).reduce((n,c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0);
    return { name, value, share: 100 * value / sum.total, fill: known >= 0 ? colors[known] : `hsl(${hash % 360} 30% 46%)` };
  }).sort((a,b) => b.value - a.value || a.name.localeCompare(b.name,"es"));
  const buttons = Object.entries(sum.buttonClicks).map(([key, clicks]) => {
    const [title, destination] = JSON.parse(key) as [string, string];
    return { key, title, destination, clicks };
  }).sort((a,b) => b.clicks - a.clicks || a.title.localeCompare(b.title, "es"));
  const clickTotal = buttons.reduce((total, row) => total + row.clicks, 0);
  const hasOptions = pie.some(row => row.name === "Página de opciones");
  const tableRows = !hasOptions && clickTotal > 0
    ? [...pie, {name: "Página de opciones", value: 0, share: 0, fill: colors[knownColors.indexOf("Página de opciones")]}]
    : pie;
  const expandButton = <button type="button" className={styles.expandOptions} aria-expanded={expanded}
    aria-controls="option-click-detail" onClick={() => setExpanded(!expanded)}>Página de opciones <span aria-hidden="true">{expanded ? "▴" : "▾"}</span></button>;
  const unit = exact ? "Aperturas" : "Promedio por día";

  return <section id="graficos" className={styles.graphs} aria-label="Gráficos de actividad" data-exact={exact}>
    <div className={styles.graphGrid}>
      <article className={styles.graphCard}><h2>Aperturas por hora</h2><p>{scope && `${scope} · `}{exact ? "Aperturas del día" : "Promedio diario en cada hora"} · Hora de Chile</p>
        <div className={styles.linePlot}><ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart accessibilityLayer title="Aperturas por hora" data={hours} margin={{left: 0,right: 14,top: 12,bottom: 8}}>
            <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 4"/>
            <XAxis dataKey="hour" tickLine={false} axisLine={false} tick={tick} tickMargin={8} ticks={[0,4,8,12,16,20,23]} tickFormatter={h => String(h).padStart(2,"0")+" h"}/>
            <YAxis width={32} allowDecimals={!exact} domain={[0,(max: number) => Math.max(1, Math.ceil(max))]} axisLine={false} tickLine={false} tick={tick} tickFormatter={v => number.format(v)}/>
            <Tooltip labelFormatter={h => hourLabel(Number(h))} formatter={v => [number.format(Number(v)),unit]}/>
            <Line type="monotone" strokeLinejoin="round" strokeLinecap="round" dataKey="value" stroke="var(--brand)" strokeWidth={2.5} dot={false} activeDot={{r:5}} isAnimationActive={false}/>
          </LineChart>
        </ResponsiveContainer></div>
      </article>
      <article className={styles.graphCard}><h2>Destino de las aperturas</h2><p>{scope ? `${scope} · ${number.format(sum.total)} aperturas` : "Destino inicial de cada apertura"}</p>
        {pie.length ? <div className={styles.piePlot}><ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <PieChart title="Destino de las aperturas"><Pie data={pie} nameKey="name" dataKey="value" outerRadius="90%" stroke="white" strokeWidth={pie.length > 1 ? 2 : 0} isAnimationActive={false}
              onClick={sector => { if (sector.name === "Página de opciones") setExpanded(open => !open); }}/>
            <Tooltip formatter={(v, name) => [`${number.format(Number(v))} en total · ${number.format(Number(v) / divisor)} por día`,name]}/></PieChart>
        </ResponsiveContainer></div> : <p className={styles.noData}>Sin aperturas para distribuir.</p>}
        {tableRows.length > 0 && <table>
          <thead><tr><th>Destino</th><th>Total</th><th aria-label="Promedio por día">Prom./día</th><th>%</th></tr></thead>
          {tableRows.map(row => {
            const isOptions = row.name === "Página de opciones";
            return <Fragment key={row.name}>
              <tbody><tr>
                <td><i aria-hidden="true" style={{background: row.fill}}/>{isOptions ? expandButton : row.name}
                  {isOptions && expanded && clickTotal > 0 && !clicksError &&
                    <small className={styles.clickBasis}>{number.format(clickTotal)} clics · % del total de clics</small>}
                </td>
                <td>{number.format(row.value)}</td><td>{number.format(row.value / divisor)}</td><td>{sum.total ? number.format(row.share) + "%" : "—"}</td>
              </tr></tbody>
              {isOptions && <tbody id="option-click-detail" className={styles.optionRows} hidden={!expanded} aria-label="Clics por botón">
                {clicksError || !clickTotal ? <tr><td colSpan={4}>{clicksError ? "No pudimos cargar el desglose. Vuelve a cargar la página." : "Sin clics registrados en este período."}</td></tr> :
                  buttons.map(button => <tr key={button.key}>
                    <td><i aria-hidden="true" style={{background: row.fill}}/>{button.title}
                      {button.title !== button.destination && <small className={styles.buttonDestination}>{button.destination}</small>}
                    </td>
                    <td>{number.format(button.clicks)} {button.clicks === 1 ? "clic" : "clics"}</td>
                    <td>{number.format(button.clicks / divisor)}</td>
                    <td>{number.format(100 * button.clicks / clickTotal)}%</td>
                  </tr>)}
              </tbody>}
            </Fragment>;
          })}
        </table>}
      </article>
    </div>
  </section>;
}
