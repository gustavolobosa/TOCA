"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./icon";
import styles from "./activity-client-filter.module.css";

type Client = { id: string; name: string };
const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim();

export function ActivityClientFilter({ clients, selected, onChange }: {
  clients: Client[]; selected: Set<string> | null; onChange: (ids: Set<string> | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const picked = clients.filter(client => !selected || selected.has(client.id));
  const label = !picked.length ? "Ninguno" : picked.length === clients.length ? "Todos" :
    picked.length === 1 ? picked[0].name : `${picked.length} seleccionados`;
  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    function outside(event: PointerEvent) {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  function toggle(client: Client) {
    const next = new Set(picked.map(item => item.id));
    if (!next.delete(client.id)) next.add(client.id);
    onChange(next.size === clients.length ? null : next);
  }
  const term = normalize(search);
  const options = clients.filter(client => normalize(client.name).includes(term));
  return <div className={styles.filter} ref={box}
    onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    onKeyDown={e => { if (e.key === "Escape") { setOpen(false); trigger.current?.focus(); } }}>
    <button type="button" className={styles.trigger} ref={trigger} aria-expanded={open} aria-controls={id}
      onClick={() => {setSearch(""); setOpen(!open);}}>
      <Icon name="users"/><span>Clientes <strong>{label}</strong></span><Icon name="chevron" className={styles.arrow}/>
    </button>
    {open && <div className={styles.menu} id={id} role="group" aria-label="Seleccionar clientes">
      <input ref={input} type="search" aria-label="Buscar cliente" placeholder="Buscar cliente…" value={search} onChange={e => setSearch(e.target.value)} />
      <div className={styles.commands}>
        <button type="button" onClick={() => onChange(null)} disabled={picked.length === clients.length}>Todos</button>
        <button type="button" onClick={() => onChange(new Set())} disabled={!picked.length}>Ninguno</button>
      </div>
      <div className={styles.list}>
        {options.map(client => <label key={client.id}><input type="checkbox" checked={!selected || selected.has(client.id)} onChange={() => toggle(client)}/><span>{client.name}</span></label>)}
        {!options.length && <p>{clients.length ? "Sin coincidencias." : "Todavía no hay clientes."}</p>}
      </div>
    </div>}
  </div>;
}
