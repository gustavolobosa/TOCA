"use client";

import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { destinationLabel } from "@/lib/destinations";
import { saveDrawing, savePositions } from "./actions";
import { gridSize, maxCoordinate, maxShapes, shapeKinds, type FloorDrawing, type FloorShape, type FloorTag, type Move, type Point, type ShapeKind } from "./types";
import styles from "./floor.module.css";

export type FloorData = { loadError: boolean; owner: string; name: string; drawing: FloorDrawing | null; tags: FloorTag[]; siteUrl: string };
type Props = FloorData & { usage: Record<number, number> | null; period: string };
type Drag = { ghost?: HTMLElement; pointer: number; element: HTMLElement; tag: FloorTag | null; start: Point; offset: Point; moved: boolean };
type LocalMove = Move & { saved?: boolean };
type FigureGesture = {
  pointer: number; shape: FloorShape; start: Point; mode: "move" | "resize" | "rotate";
  startAngle: number; next: FloorShape;
};
const tagWidth = 144, tagHeight = 60;
const clamp = (value: number) => Math.min(maxCoordinate, Math.max(0, Math.round(value)));
const shapeLabels: Record<ShapeKind, string> = { rectangle: "Rectángulo", circle: "Círculo", line: "Línea", text: "Texto" };
const shapeSizes: Record<ShapeKind, [number, number]> = { rectangle: [120, 80], circle: [80, 80], line: [140, 4], text: [120, 40] };
const arrows: Record<string, Point> = { ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 } };
const formatCount = new Intl.NumberFormat("es-CL");
const normalizeAngle = (degrees: number) => ((Math.round(degrees) % 360) + 360) % 360;

function rotateOffset(x: number, y: number, degrees: number): Point {
  const radians = degrees * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

function shapeHandle(shape: FloorShape, offsetX: number, offsetY: number): Point {
  const offset = rotateOffset(offsetX, offsetY, shape.rotation ?? 0);
  return { x: shape.x + shape.width / 2 + offset.x, y: shape.y + shape.height / 2 + offset.y };
}

function pointerAngle(pointer: Point, center: Point) {
  return Math.atan2(pointer.y - center.y, pointer.x - center.x) * 180 / Math.PI;
}

export function FloorPanel({ owner, name, drawing, tags, siteUrl, usage, period, loadError }: Props) {
  const [zoom, setZoom] = useState(1);
  const [snap, setSnap] = useState(true);
  const [toolsOpen, setToolsOpen] = useState(true);
  const [selectedShapeId, selectShape] = useState<string | null>(null);
  const [savedDrawing, setSavedDrawing] = useState<FloorDrawing | null>(null);
  const [pendingShapes, setPendingShapes] = useState<FloorShape[] | null>(null);
  const [draft, setDraft] = useState<FloorShape | null>(null);
  const [shapeMessage, setShapeMessage] = useState("");
  const figureGesture = useRef<FigureGesture | null>(null);
  const writing = useRef(false);
  const confirmed = savedDrawing && drawing && savedDrawing.revision > drawing.revision ? savedDrawing : drawing;
  const shapes = pendingShapes ?? confirmed?.shapes ?? [];
  const selectedShape = shapes.find(shape => shape.id === selectedShapeId);
  const align = (value: number) => clamp(snap ? Math.round(value / gridSize) * gridSize : value);
  const minSize = (value: number, minimum = 4) => Math.max(minimum, align(value));
  const toolToggle = useRef<HTMLButtonElement>(null);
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
  function changeZoom(scale: number, anchor?: Point) {
    const view = viewport.current;
    const next = Math.max(0.25, Math.min(2, scale));
    if (!view || drag.current || figureGesture.current || next === zoom) return;
    const x = anchor?.x ?? view.clientWidth / 2;
    const y = anchor?.y ?? view.clientHeight / 2;
    const planeX = (view.scrollLeft + x) / zoom;
    const planeY = (view.scrollTop + y) / zoom;
    flushSync(() => setZoom(next));
    view.scrollLeft = planeX * next - x;
    view.scrollTop = planeY * next - y;
  }
  const zoomFromWheel = useEffectEvent((event: WheelEvent) => {
    const view = viewport.current;
    if (!view || !event.deltaY) return;
    event.preventDefault();
    const bounds = view.getBoundingClientRect();
    const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.clientHeight : 1;
    const delta = Math.max(-100, Math.min(100, event.deltaY * units));
    changeZoom(zoom * Math.exp(-delta * 0.003), { x: event.clientX - bounds.left, y: event.clientY - bounds.top });
  });
  useEffect(() => {
    const view = viewport.current;
    if (!view) return;
    const wheel = (event: WheelEvent) => zoomFromWheel(event);
    view.addEventListener("wheel", wheel, { passive: false });
    return () => view.removeEventListener("wheel", wheel);
  }, [owner, loadError]);

  function navigatePlane(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || event.ctrlKey || event.metaKey || event.altKey) return;
    const direction = arrows[event.key];
    if (direction) {
      event.preventDefault();
      event.currentTarget.scrollBy(direction.x * 48, direction.y * 48);
    } else if (event.key === "+" || event.key === "=" || event.key === "-" || event.key === "−") {
      event.preventDefault();
      changeZoom(zoom * (event.key === "+" || event.key === "=" ? 1.25 : 0.8));
    }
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
    const after = to && { x: align(to.x), y: align(to.y) };
    if (from?.x === after?.x && from?.y === after?.y) return;
    const queued = pending.current.get(tag.id);
    const change = { id: tag.id, before: queued ? queued.before : from, after };
    pending.current.set(tag.id, change);
    setMoves(current => new Map(current).set(tag.id, change));
    setMessage("");
    setShapeMessage("");
    void flush();
  }
  function start(e: PointerEvent<HTMLElement>, tag: FloorTag | null) {
    if (!e.isPrimary || e.button !== 0 || figureGesture.current || !viewport.current) return;
    if (!tag && (e.pointerType === "touch" || (e.target as Element).closest("button"))) return;
    selectShape(null);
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
  async function persistShapes(next: FloorShape[]) {
    if (!confirmed || writing.current) return;
    writing.current = true;
    setPendingShapes(next);
    setShapeMessage("");
    try {
      const result = await saveDrawing(owner, { revision: confirmed.revision, shapes: next });
      if ("revision" in result && typeof result.revision === "number") {
        setSavedDrawing({ revision: result.revision, shapes: next });
        setShapeMessage("Figuras guardadas.");
      } else {
        setShapeMessage(result.error ?? "No pudimos guardar las figuras.");
        router.refresh();
      }
    } catch {
      setShapeMessage("No pudimos confirmar el guardado de las figuras. Vuelve a intentarlo.");
      router.refresh();
    } finally {
      writing.current = false;
      setPendingShapes(null);
    }
  }
  function editShape(shape: FloorShape) {
    void persistShapes(shapes.map(item => item.id === shape.id ? shape : item));
  }
  function addShape(kind: ShapeKind) {
    const view = viewport.current;
    if (!view || !confirmed || writing.current || shapes.length >= maxShapes) return;
    const [width, height] = shapeSizes[kind];
    const shape = {
      id: crypto.randomUUID(), kind, width, height, rotation: 0, text: kind === "text" ? shapeLabels.text : "",
      x: align((view.scrollLeft + 24) / zoom), y: align((view.scrollTop + 24) / zoom),
    };
    select(null);
    selectShape(shape.id);
    void persistShapes([...shapes, shape]);
  }
  function startFigure(event: PointerEvent<HTMLButtonElement>, shape: FloorShape, mode: FigureGesture["mode"] = "move") {
    const bounds = plane.current?.getBoundingClientRect();
    if (!bounds || !event.isPrimary || event.button !== 0 || writing.current || drag.current) return;
    event.stopPropagation();
    select(null);
    selectShape(shape.id);
    event.currentTarget.setPointerCapture(event.pointerId);
    const start = { x: event.clientX, y: event.clientY };
    const center = shapeHandle(shape, 0, 0);
    const startAngle = mode === "rotate" ? pointerAngle(start, { x: bounds.left + center.x * zoom, y: bounds.top + center.y * zoom }) : 0;
    figureGesture.current = { pointer: event.pointerId, shape, start, mode, startAngle, next: shape };
  }
  function trackFigure(event: PointerEvent) {
    const gesture = figureGesture.current;
    if (!gesture || gesture.pointer !== event.pointerId) return;
    const { shape, start, mode } = gesture;
    const dx = (event.clientX - start.x) / zoom;
    const dy = (event.clientY - start.y) / zoom;
    if (gesture.next === shape && Math.hypot(dx, dy) * zoom < 4) return;
    if (mode === "rotate") {
      const bounds = plane.current?.getBoundingClientRect();
      if (!bounds) return;
      const center = shapeHandle(shape, 0, 0);
      const pointer = { x: event.clientX, y: event.clientY };
      const angle = pointerAngle(pointer, { x: bounds.left + center.x * zoom, y: bounds.top + center.y * zoom });
      gesture.next = { ...shape, rotation: normalizeAngle((shape.rotation ?? 0) + angle - gesture.startAngle) };
    } else if (mode === "resize") {
      const rotation = shape.rotation ?? 0;
      const local = rotateOffset(dx, dy, -rotation);
      const width = Math.abs(local.x) < 0.5 ? shape.width : minSize(shape.width + local.x, 12);
      const height = shape.kind === "line" || Math.abs(local.y) < 0.5 ? shape.height : minSize(shape.height + local.y, 12);
      const halfWidthChange = (width - shape.width) / 2;
      const halfHeightChange = (height - shape.height) / 2;
      const centerChange = rotateOffset(halfWidthChange, halfHeightChange, rotation);
      gesture.next = { ...shape, width, height,
        x: clamp(shape.x + centerChange.x - halfWidthChange),
        y: clamp(shape.y + centerChange.y - halfHeightChange),
      };
    } else {
      gesture.next = { ...shape, x: align(shape.x + dx), y: align(shape.y + dy) };
    }
    setDraft(gesture.next);
  }
  function finishFigure(event: PointerEvent) {
    const gesture = figureGesture.current;
    if (!gesture || gesture.pointer !== event.pointerId) return;
    figureGesture.current = null;
    setDraft(null);
    if (event.type !== "pointerup") return;
    const { shape, next } = gesture;
    if (shape.x !== next.x || shape.y !== next.y || shape.width !== next.width || shape.height !== next.height ||
        (shape.rotation ?? 0) !== (next.rotation ?? 0)) editShape(next);
  }

  const peak = tags.reduce((max, tag) => Math.max(max, usage?.[tag.id] ?? 0), 1);
  function tagButton(tag: FloorTag) {
    const count = usage?.[tag.id] ?? 0;
    const level = Math.ceil(5 * count / peak);
    const pos = position(tag);
    return <button key={tag.id} type="button" className={styles.tag} aria-pressed={tag.id === selectedId}
      style={{ "--usage-color": level ? `var(--heat-${level})` : "white", ...(pos && { position: "absolute", left: pos.x, top: pos.y }) } as CSSProperties}
      title={tag.name} onPointerDown={e => start(e, tag)} onClick={() => { if (!suppressClick.current) { selectShape(null); select(tag.id); } }}
      onKeyDown={e => {
        if (!pos) return;
        const step = arrows[e.key];
        if (!step) return;
        const distance = snap ? gridSize : 10;
        e.preventDefault();
        move(tag, { x: pos.x + step.x * distance, y: pos.y + step.y * distance });
      }}>
      <Icon name="nfc" /><span><b>{tag.name}</b><small>{tag.groupName ?? "Sin grupo"}</small></span>
      <span className={styles.state}>{tag.state}</span>
      {usage && <span className={styles.count} aria-label={`${count} ${count === 1 ? "apertura" : "aperturas"}`}>{formatCount.format(count)}</span>}
    </button>;
  }
  const placed = tags.filter(tag => position(tag));
  const unplaced = tags.filter(tag => !position(tag));
  const extents = shapes.map(shape => {
    const rotation = shape.rotation ?? 0;
    const horizontal = rotateOffset(shape.width / 2, 0, rotation);
    const vertical = rotateOffset(0, shape.height / 2, rotation);
    return {
      x: shape.x + shape.width / 2 + Math.abs(horizontal.x) + Math.abs(vertical.x),
      y: shape.y + shape.height / 2 + Math.abs(horizontal.y) + Math.abs(vertical.y),
    };
  });
  const width = Math.max(
    placed.reduce((w, tag) => Math.max(w, position(tag)!.x + tagWidth + 360), 1200),
    ...extents.map(edge => edge.x + 120),
  );
  const height = Math.max(
    placed.reduce((h, tag) => Math.max(h, position(tag)!.y + tagHeight + 240), 650),
    ...extents.map(edge => edge.y + 120),
  );
  const activeShape = draft ?? selectedShape;
  const resizeHandle = activeShape && shapeHandle(activeShape, activeShape.width / 2, activeShape.kind === "line" ? 0 : activeShape.height / 2);
  const rotationHandle = activeShape && shapeHandle(activeShape, 0, -activeShape.height / 2 - 25 / zoom);
  return <section aria-labelledby={`floor-title-${owner}`} className={styles.panel} onPointerMove={event => { track(event); trackFigure(event); }}
    onPointerUp={event => { finish(event); finishFigure(event); }}
    onPointerCancel={event => { finish(event); finishFigure(event); }}
    onLostPointerCapture={event => { finish(event); finishFigure(event); }}>
    <div className={styles.head}><div><h2 id={`floor-title-${owner}`}>Plano de NFC</h2>{owner && <p>{name} · {period === "Promedio histórico" ? "Histórico completo" : period}</p>}</div>
    </div>
    {loadError && <p role="alert">No pudimos cargar el plano de este comercio.</p>}
    {owner && !loadError && <>
      <div className={styles.workspace}>
        <div className={styles.canvas}>
          <p id={`floor-navigation-${owner}`} className="sr-only">Usa las flechas para desplazarte. Usa más y menos para cambiar el zoom.</p>
          <div ref={viewport} className={styles.viewport} tabIndex={0} aria-label="Plano de NFC" role="region"
            aria-describedby={`floor-navigation-${owner}`} onKeyDown={navigatePlane} onPointerDown={event => start(event, null)}>
            <div className={styles.frame} style={{width: width * zoom, height: height * zoom}}>
              <div ref={plane} className={styles.plane} style={{width, height, transform: `scale(${zoom})`}}>
                {shapes.map(shape => {
                  const view = draft?.id === shape.id ? draft : shape;
                  return <button type="button" key={shape.id} className={styles.figure} data-kind={shape.kind}
                    aria-label={shape.text || shapeLabels[shape.kind]} aria-pressed={shape.id === selectedShapeId}
                    style={{left: view.x, top: view.y, width: view.width, height: view.height, transform: `rotate(${view.rotation ?? 0}deg)`}}
                    onPointerDown={event => startFigure(event, shape)}
                    onClick={() => { select(null); selectShape(shape.id); }}
                    onKeyDown={event => {
                      const step = arrows[event.key];
                      if (!step) return;
                      event.preventDefault();
                      const distance = snap ? gridSize : 1;
                      editShape({ ...shape, x: align(shape.x + step.x * distance), y: align(shape.y + step.y * distance) });
                    }}>{shape.text}</button>;
                })}
                {activeShape && resizeHandle && <button type="button" className={styles.resizeHandle}
                  aria-label={activeShape.kind === "line" ? "Cambiar largo de línea" : "Cambiar tamaño de figura"}
                  style={{ left: Math.max(13 / zoom, resizeHandle.x), top: Math.max(13 / zoom, resizeHandle.y),
                    transform: `translate(-50%, -50%) scale(${1 / zoom})` }}
                  onPointerDown={event => startFigure(event, activeShape, "resize")}
                  onKeyDown={event => {
                    const step = arrows[event.key];
                    if (!step) return;
                    event.preventDefault();
                    const distance = snap ? gridSize : 1;
                    const width = step.x ? minSize(activeShape.width + step.x * distance, 12) : activeShape.width;
                    const height = step.y && activeShape.kind !== "line" ? minSize(activeShape.height + step.y * distance, 12) : activeShape.height;
                    if (width !== activeShape.width || height !== activeShape.height) editShape({ ...activeShape, width, height });
                  }}/>}
                {activeShape && rotationHandle && <button type="button" className={styles.rotateHandle}
                  aria-label="Girar figura" title="Arrastra para girar"
                  style={{ left: Math.max(15 / zoom, rotationHandle.x), top: Math.max(15 / zoom, rotationHandle.y),
                    transform: `translate(-50%, -50%) scale(${1 / zoom})` }}
                  onPointerDown={event => startFigure(event, activeShape, "rotate")}
                  onKeyDown={event => {
                    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                    event.preventDefault();
                    const step = event.key === "ArrowRight" ? 15 : -15;
                    editShape({ ...activeShape, rotation: normalizeAngle((activeShape.rotation ?? 0) + step) });
                  }}><span aria-hidden="true">↻</span></button>}
                {placed.map(tagButton)}
              </div>
            </div>
          </div>
          <div className={styles.island} onKeyDown={event => {
            if (event.key === "Escape") { setToolsOpen(false); toolToggle.current?.focus(); }
          }}>
            <div id={`floor-tools-${owner}`} role="group" aria-label="Herramientas del plano" hidden={!toolsOpen}>
              {shapeKinds.map(kind => <button type="button" key={kind} aria-label={`Agregar ${shapeLabels[kind].toLowerCase()}`}
                title={shapeLabels[kind]} disabled={!drawing || !!pendingShapes || shapes.length >= maxShapes} onClick={() => addShape(kind)}>
                <span aria-hidden="true" className={styles.toolIcon} data-tool={kind}>{kind === "text" ? "T" : ""}</span>
              </button>)}
              <button type="button" aria-label="Ajustar a la cuadrícula" title="Ajustar a la cuadrícula" aria-pressed={snap} onClick={() => setSnap(!snap)}>
                <span aria-hidden="true" className={styles.toolIcon} data-tool="grid"/>
              </button>
            </div>
            <button type="button" ref={toolToggle} className={styles.toolsToggle} aria-expanded={toolsOpen}
              aria-controls={`floor-tools-${owner}`} aria-label={toolsOpen ? "Ocultar herramientas" : "Mostrar herramientas"}
              title={toolsOpen ? "Ocultar herramientas" : "Mostrar herramientas"} onClick={() => setToolsOpen(!toolsOpen)}>
              <Icon name="chevron"/>
            </button>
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
      {selectedShape && <div className={styles.shapeFields} key={JSON.stringify(selectedShape)}>
        {selectedShape.kind === "text" && <label>Texto<input defaultValue={selectedShape.text} maxLength={80} disabled={!!pendingShapes}
          onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}
          onBlur={event => {
            const text = event.target.value.trim();
            if (text !== selectedShape.text) editShape({ ...selectedShape, text });
          }}/></label>}
        {selectedShape.kind !== "line" && <label>Alto
            <input type="number" min={4} max={maxCoordinate}
              defaultValue={selectedShape.height} disabled={!!pendingShapes} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}
              onBlur={event => {
                const value = event.target.valueAsNumber;
                if (Number.isFinite(value)) {
                  const size = minSize(value);
                  event.target.value = String(size);
                  if (size !== selectedShape.height) editShape({ ...selectedShape, height: size });
                } else event.target.value = String(selectedShape.height);
              }}/>
          </label>}
        <button type="button" className="text-button" disabled={!!pendingShapes} onClick={() => {
          selectShape(null);
          toolToggle.current?.focus();
          void persistShapes(shapes.filter(shape => shape.id !== selectedShape.id));
        }}>Eliminar figura</button>
      </div>}
      {!drawing && <p className="muted">La edición de figuras todavía no está disponible.</p>}
      {usage ? <div className={styles.legend}>Menos <span aria-hidden="true">{[1,2,3,4,5].map(level => <i key={level} style={{background: `var(--heat-${level})`}}/>)}</span> Más aperturas</div>
        : <p className="muted">No se pudo cargar el uso de los NFC.</p>}
      {!!unplaced.length && <section className={styles.tray}><h2>Sin ubicar <small>({unplaced.length})</small></h2>
        <div className={styles.chips}>{unplaced.map(tagButton)}</div></section>}
      <p role="status" className="muted">{saving || pendingShapes ? "Guardando…" : shapeMessage || message || (!tags.length ? "Este comercio todavía no tiene NFC." : "")}</p>
    </>}
  </section>;
}
