"use client";

import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { destinationLabel } from "@/lib/destinations";
import { savePositions } from "./actions";
import { maxCoordinate, type FloorTag, type Move, type Point } from "./types";
import styles from "./floor.module.css";

type Props = { owner: string; name: string; clients: { id: string; name: string }[]; isAdmin: boolean; tags: FloorTag[]; siteUrl: string };
type Drag = { pointer: number; element: HTMLElement; tag: FloorTag | null; start: Point; offset: Point; moved: boolean };
const tagWidth = 144, tagHeight = 60;
const clamp = (value: number) => Math.min(maxCoordinate, Math.max(0, Math.round(value)));
function color(id: string | null) {
  if (!id) return "#5c697a";
  let hash = 0;
  for (const ch of id) hash = (Math.imul(31, hash) + ch.charCodeAt(0)) | 0;
  return `hsl(${(hash >>> 0) % 360} 51% 36%)`;
}

export function FloorPanel({ owner, name, clients, isAdmin, tags, siteUrl }: Props) {
  const router = useRouter();
  const [moves, setMoves] = useState(new Map<number, Move>());
  const pending = useRef(new Map<number, Move>());
  const flushing = useRef(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [selectedId, select] = useState<number | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const plane = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const selected = tags.find(t => t.id === selectedId);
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
            if (error || remaining.get(change.id) === change) remaining.delete(change.id);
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
    const offset = tag ? { x: e.clientX-box.left, y: e.clientY-box.top } : { x: viewport.current.scrollLeft, y: viewport.current.scrollTop };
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
    d.element.style.setProperty("--drag-x", `${e.clientX-d.offset.x}px`);
    d.element.style.setProperty("--drag-y", `${e.clientY-d.offset.y}px`);
    d.element.classList.add(styles.dragging);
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
    d.element.classList.remove(styles.dragging);
    d.element.style.removeProperty("--drag-x");
    d.element.style.removeProperty("--drag-y");
    if (!d.moved) return;
    suppressClick.current = true;
    window.setTimeout(() => { suppressClick.current = false; }, 0);
    if (e.type !== "pointerup" || !d.tag || !viewport.current || !plane.current) return;
    const view = viewport.current.getBoundingClientRect();
    if (e.clientX < view.left || e.clientX >= view.right || e.clientY < view.top || e.clientY >= view.bottom) return;
    const world = plane.current.getBoundingClientRect();
    move(d.tag, { x: e.clientX-world.left-d.offset.x, y: e.clientY-world.top-d.offset.y });
  }
  function tagButton(tag: FloorTag) {
    const pos = position(tag);
    return <button key={tag.id} type="button" className={styles.tag} aria-pressed={tag.id === selectedId}
      style={{ "--group-color": color(tag.groupId), ...(pos && { position: "absolute", left: pos.x, top: pos.y }) } as CSSProperties}
      title={tag.name} onPointerDown={e => start(e, tag)} onClick={() => { if (!suppressClick.current) select(tag.id); }}
      onKeyDown={e => {
        if (!pos) return;
        const steps: Record<string, Point> = { ArrowUp: { x: 0, y: -10 }, ArrowDown: { x: 0, y: 10 }, ArrowLeft: { x: -10, y: 0 }, ArrowRight: { x: 10, y: 0 } };
        const step = steps[e.key]; if (!step) return;
        e.preventDefault(); move(tag, { x: pos.x+step.x, y: pos.y+step.y });
      }}>
      <Icon name="nfc" /><span><b>{tag.name}</b><small>{tag.groupName ?? "Sin grupo"}</small></span>
      <span className={styles.state}>{tag.state}</span>
    </button>;
  }
  const placed = tags.filter(tag => position(tag));
  const unplaced = tags.filter(tag => !position(tag));
  const groups = new Map(tags.map(tag => [tag.groupId, tag.groupName ?? "Sin grupo"]));
  const width = placed.reduce((w, tag) => Math.max(w, position(tag)!.x + tagWidth + 360), 1200);
  const height = placed.reduce((h, tag) => Math.max(h, position(tag)!.y + tagHeight + 240), 650);
  return <section className={styles.panel} onPointerMove={track} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
    <div className={styles.head}><div><h1>Panel</h1>{owner && <p>{name} · {tags.length} NFC</p>}</div>
    </div>
    {isAdmin && <label className={styles.client}>Cliente<select defaultValue={owner} disabled={saving} onChange={e => {
      router.push(e.target.value ? `/panel?cliente=${encodeURIComponent(e.target.value)}` : "/panel");
    }}><option value="">Selecciona un cliente</option>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
    {owner && <>
      <div className={styles.workspace}>
        <div ref={viewport} className={styles.viewport} tabIndex={0} aria-label="Plano de NFC" role="region" onPointerDown={e => start(e, null)}>
          <div ref={plane} className={styles.plane} style={{width, height}}>{placed.map(tagButton)}</div>
        </div>
        {selected && <aside className={styles.detail} aria-label="Configuración del NFC">
          <header><h2>{selected.name}</h2><button className="text-button" onClick={() => select(null)} aria-label="Cerrar configuración">Cerrar</button></header>
          <dl><dt>Estado</dt><dd>{selected.state}</dd><dt>Grupo</dt><dd>{selected.groupName ?? "Sin grupo"}</dd>
            <dt>Enlace individual</dt><dd>{siteUrl}/t/{selected.slug}</dd>
            <dt>{selected.groupId ? "Destino del grupo" : "Destino individual"}</dt><dd>{selected.needsConfiguration ? "Pendiente de configuración" : destinationLabel(selected.type)}</dd>
            {!selected.needsConfiguration && <><dt>Dirección</dt><dd>{selected.type === "options" ? siteUrl : ""}{selected.url}</dd></>}
            {!selected.needsConfiguration && selected.type === "options" && <><dt>Botones</dt><dd>{selected.options.map(b => <div key={b.id}><b>{b.title}</b><div>{b.url}</div></div>)}</dd></>}
          </dl>
          <button className="button button-secondary" onClick={() => {
            if (position(selected)) move(selected, null);
            else if (viewport.current) move(selected, { x: viewport.current.scrollLeft+20, y: viewport.current.scrollTop+20 });
          }}>{position(selected) ? "Devolver a Sin ubicar" : "Ubicar en el plano"}</button>
        </aside>}
      </div>
      {groups.size > 0 && <ul className={styles.legend} aria-label="Colores por grupo">{[...groups].map(([id,label]) =>
        <li key={id ?? "none"}><i style={{background:color(id)}} />{label}</li>)}</ul>}
      {!!unplaced.length && <section className={styles.tray}><h2>Sin ubicar <small>({unplaced.length})</small></h2>
        <div className={styles.chips}>{unplaced.map(tagButton)}</div></section>}
      <p role="status" className="muted">{saving ? "Guardando posición…" : message || (tags.length
        ? "Arrastra un NFC para ubicarlo o usa las flechas del teclado para moverlo." : "Este cliente todavía no tiene NFC.")}</p>
    </>}
  </section>;
}
