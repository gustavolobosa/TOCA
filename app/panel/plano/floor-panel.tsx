"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { destinationLabel } from "@/lib/destinations";
import { savePositions } from "./actions";
import { maxCoordinate, type FloorTag, type Move, type Point } from "./types";
import styles from "./floor.module.css";

export type FloorData = { loadError: boolean; owner: string; name: string; clients: { id: string; name: string }[]; isAdmin: boolean; tags: FloorTag[]; siteUrl: string };
type Props = FloorData & { usage: Record<number, number> | null; period: string };
type Drag = { ghost?: HTMLElement; pointer: number; element: HTMLElement; tag: FloorTag | null; start: Point; offset: Point; moved: boolean };
type LocalMove = Move & { saved?: boolean };
const tagWidth = 144, tagHeight = 60;
const clamp = (value: number) => Math.min(maxCoordinate, Math.max(0, Math.round(value)));
const formatCount = new Intl.NumberFormat("es-CL");

export function FloorPanel({ owner, name, clients, isAdmin, tags, siteUrl, usage, period, loadError }: Props) {
  const [zoom, setZoom] = useState(1);
  const router = useRouter();
  const [moves, setMoves] = useState(new Map<number, LocalMove>());
  const pending = useRef(new Map<number, Move>());
  const flushing = useRef(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [selectedId, select] = useState<number | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const plane = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  useEffect(() => {
    const currentDrag = drag;
    return () => currentDrag.current?.ghost?.remove();
  }, []);
  const suppressClick = useRef(false);
  function changeZoom(next: number) {
    const view = viewport.current;
    if (!view || drag.current || next === zoom) return;
    const centerX = (view.scrollLeft + view.clientWidth / 2) / zoom;
    const centerY = (view.scrollTop + view.clientHeight / 2) / zoom;
    flushSync(() => setZoom(next));
    view.scrollLeft = centerX * next - view.clientWidth / 2;
    view.scrollTop = centerY * next - view.clientHeight / 2;
  }
  const selected = tags.find(t => t.id === selectedId);
  // La acción puede terminar antes de que React reciba las coordenadas revalidadas.
  if (moves.size) {
    let remaining: Map<number, LocalMove> | undefined;
    for (const tag of tags) {
      const change = moves.get(tag.id);
      if (change?.saved && change.after?.x === tag.position?.x && change.after?.y === tag.position?.y) {
        remaining ??= new Map(moves);
        remaining.delete(tag.id);
      }
    }
    if (remaining) setMoves(remaining);
  }
  function position(tag: FloorTag) {
    const change = moves.get(tag.id);
    return change ? change.after : tag.position;
  }
  async function flush() {
    if (flushing.current) return;
    flushing.current = true;
    setSaving(true);
    let failure = "";
    try {
      while (pending.current.size) {
        const batch = [...pending.current.values()];
        pending.current.clear();
        let error: string;
        try {
          error = await savePositions(owner, batch);
        } catch {
          error = "No pudimos confirmar el guardado. Revisa la posición e intenta nuevamente.";
        }
        // Un movimiento posterior de la misma ficha depende de que este se haya guardado.
        if (error) {
          failure = error;
          for (const change of batch) pending.current.delete(change.id);
          router.refresh();
        }
        setMoves(current => {
          const remaining = new Map(current);
          for (const change of batch) {
            if (error) remaining.delete(change.id);
            else if (remaining.get(change.id) === change) remaining.set(change.id, { ...change, saved: true });
          }
          return remaining;
        });
      }
      setMessage(failure || "Plano guardado.");
    } finally {
      flushing.current = false;
      setSaving(false);
    }
  }
  function move(tag: FloorTag, to: Point | null) {
    const from = position(tag);
    const after = to && { x: clamp(to.x), y: clamp(to.y) };
    if (from?.x === after?.x && from?.y === after?.y) return;
    const queued = pending.current.get(tag.id);
    const change = { id: tag.id, before: queued ? queued.before : from, after };
    pending.current.set(tag.id, change);
    setMoves(current => new Map(current).set(tag.id, change));
    setMessage("");
    void flush();
  }
  function start(e: PointerEvent<HTMLElement>, tag: FloorTag | null) {
    if (!e.isPrimary || e.button !== 0 || !viewport.current) return;
    if (!tag && (e.pointerType === "touch" || (e.target as Element).closest("button"))) return;
    const box = e.currentTarget.getBoundingClientRect();
    const sourceScale = tag && position(tag) ? zoom : 1;
    const offset = tag ? { x: (e.clientX-box.left)/sourceScale, y: (e.clientY-box.top)/sourceScale } : { x: viewport.current.scrollLeft, y: viewport.current.scrollTop };
    drag.current = { pointer: e.pointerId, element: e.currentTarget, tag, offset, start: { x: e.clientX, y: e.clientY }, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function track(e: PointerEvent) {
    const d = drag.current, view = viewport.current;
    if (!d || d.pointer !== e.pointerId || !view) return;
    const dx = e.clientX-d.start.x, dy = e.clientY-d.start.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    if (!d.tag) { view.scrollLeft = d.offset.x-dx; view.scrollTop = d.offset.y-dy; return; }
    if (!d.ghost) {
      const ghost = d.element.cloneNode(true) as HTMLElement;
      ghost.setAttribute("aria-hidden", "true");
      ghost.tabIndex = -1;
      ghost.classList.add(styles.dragging);
      ghost.style.backgroundColor = getComputedStyle(d.element).backgroundColor;
      ghost.style.transform = `scale(${zoom})`;
      document.body.appendChild(ghost);
      d.ghost = ghost;
    }
    d.ghost.style.left = `${e.clientX - d.offset.x * zoom}px`;
    d.ghost.style.top = `${e.clientY - d.offset.y * zoom}px`;
    const r = view.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom) {
      if (e.clientX > r.right-28) view.scrollLeft += 16;
      if (e.clientX < r.left+28) view.scrollLeft -= 16;
      if (e.clientY > r.bottom-28) view.scrollTop += 16;
      if (e.clientY < r.top+28) view.scrollTop -= 16;
    }
  }
  function finish(e: PointerEvent) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    suppressClick.current = true;
    window.setTimeout(() => { suppressClick.current = false; }, 0);
    const tag = d.tag;
    const view = viewport.current?.getBoundingClientRect();
    if (e.type === "pointerup" && tag && view && plane.current &&
        e.clientX >= view.left && e.clientX < view.right && e.clientY >= view.top && e.clientY < view.bottom) {
      const world = plane.current.getBoundingClientRect();
      const point = { x: (e.clientX-world.left)/zoom-d.offset.x, y: (e.clientY-world.top)/zoom-d.offset.y };
      flushSync(() => move(tag, point));
    }
    d.ghost?.remove();
  }
  const peak = tags.reduce((max, tag) => Math.max(max, usage?.[tag.id] ?? 0), 1);
  function tagButton(tag: FloorTag) {
    const count = usage?.[tag.id] ?? 0;
    const level = Math.ceil(5 * count / peak);
    const pos = position(tag);
    return <button key={tag.id} type="button" className={styles.tag} aria-pressed={tag.id === selectedId}
      style={{ "--usage-color": level ? `var(--heat-${level})` : "white", ...(pos && { position: "absolute", left: pos.x, top: pos.y }) } as CSSProperties}
      title={tag.name} onPointerDown={e => start(e, tag)} onClick={() => { if (!suppressClick.current) select(tag.id); }}
      onKeyDown={e => {
        if (!pos) return;
        const steps: Record<string, Point> = { ArrowUp: { x: 0, y: -10 }, ArrowDown: { x: 0, y: 10 }, ArrowLeft: { x: -10, y: 0 }, ArrowRight: { x: 10, y: 0 } };
        const step = steps[e.key]; if (!step) return;
        e.preventDefault(); move(tag, { x: pos.x+step.x, y: pos.y+step.y });
      }}>
      <Icon name="nfc" /><span><b>{tag.name}</b><small>{tag.groupName ?? "Sin grupo"}</small></span>
      <span className={styles.state}>{tag.state}</span>
      {usage && <span className={styles.count} aria-label={`${count} ${count === 1 ? "apertura" : "aperturas"}`}>{formatCount.format(count)}</span>}
    </button>;
  }
  const placed = tags.filter(tag => position(tag));
  const unplaced = tags.filter(tag => !position(tag));
  const width = placed.reduce((w, tag) => Math.max(w, position(tag)!.x + tagWidth + 360), 1200);
  const height = placed.reduce((h, tag) => Math.max(h, position(tag)!.y + tagHeight + 240), 650);
  return <section id="plano" aria-labelledby="floor-title" className={styles.panel} onPointerMove={track} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
    <div className={styles.head}><div><h2 id="floor-title">Plano de NFC</h2>{owner && <p>{name} · {period === "Promedio histórico" ? "Histórico completo" : period}</p>}</div>
      {owner && !loadError && <div className={styles.zoom} role="group" aria-label="Zoom del plano">
        <button type="button" aria-label="Alejar plano" disabled={zoom <= 0.25} onClick={() => changeZoom(zoom - 0.25)}>−</button>
        <output aria-label="Escala del plano">{Math.round(zoom * 100)} %</output>
        <button type="button" aria-label="Acercar plano" disabled={zoom >= 2} onClick={() => changeZoom(zoom + 0.25)}>+</button>
      </div>}
    </div>
    {isAdmin && <label className={styles.client}>Cliente<select defaultValue={owner} disabled={saving} onChange={e => {
      const url = new URL(window.location.href);
      if (e.target.value) url.searchParams.set("cliente", e.target.value);
      else url.searchParams.delete("cliente");
      router.push(url.pathname + url.search + "#plano", { scroll: false });
    }}><option value="">Selecciona un cliente</option>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
    {loadError && <p role="alert">No pudimos cargar el plano de este comercio.</p>}
    {owner && !loadError && <>
      <div className={styles.workspace}>
        <div ref={viewport} className={styles.viewport} tabIndex={0} aria-label="Plano de NFC" role="region" onPointerDown={e => start(e, null)}>
          <div className={styles.frame} style={{width: width * zoom, height: height * zoom}}>
            <div ref={plane} className={styles.plane} style={{width, height, transform: `scale(${zoom})`}}>{placed.map(tagButton)}</div>
          </div>
        </div>
        {selected && <aside className={styles.detail} aria-label="Configuración del NFC">
          <header><h2>{selected.name}</h2><button className="text-button" onClick={() => select(null)} aria-label="Cerrar configuración">Cerrar</button></header>
          <dl>{usage && <><dt>Aperturas del período</dt><dd>{formatCount.format(usage[selected.id] ?? 0)}</dd></>}<dt>Estado</dt><dd>{selected.state}</dd><dt>Grupo</dt><dd>{selected.groupName ?? "Sin grupo"}</dd>
            <dt>Enlace individual</dt><dd>{siteUrl}/t/{selected.slug}</dd>
            <dt>{selected.groupId ? "Destino del grupo" : "Destino individual"}</dt><dd>{selected.needsConfiguration ? "Pendiente de configuración" : destinationLabel(selected.type)}</dd>
            {!selected.needsConfiguration && <><dt>Dirección</dt><dd>{selected.type === "options" ? siteUrl : ""}{selected.url}</dd></>}
            {!selected.needsConfiguration && selected.type === "options" && <><dt>Botones</dt><dd>{selected.options.map(b => <div key={b.id}><b>{b.title}</b><div>{b.url}</div></div>)}</dd></>}
          </dl>
          <button className="button button-secondary" onClick={() => {
            if (position(selected)) move(selected, null);
            else if (viewport.current) move(selected, { x: (viewport.current.scrollLeft+20)/zoom, y: (viewport.current.scrollTop+20)/zoom });
          }}>{position(selected) ? "Devolver a Sin ubicar" : "Ubicar en el plano"}</button>
        </aside>}
      </div>
      {usage ? <div className={styles.legend}>Menos <span aria-hidden="true">{[1,2,3,4,5].map(level => <i key={level} style={{background: `var(--heat-${level})`}}/>)}</span> Más aperturas</div>
        : <p className="muted">No se pudo cargar el uso de los NFC.</p>}
      {!!unplaced.length && <section className={styles.tray}><h2>Sin ubicar <small>({unplaced.length})</small></h2>
        <div className={styles.chips}>{unplaced.map(tagButton)}</div></section>}
      <p role="status" className="muted">{saving ? "Guardando posición…" : message || (tags.length
        ? "Arrastra un NFC para ubicarlo o usa las flechas del teclado para moverlo." : "Este cliente todavía no tiene NFC.")}</p>
    </>}
  </section>;
}
