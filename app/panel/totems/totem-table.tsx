"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { DisclosureMenu } from "@/components/disclosure-menu";
import { Icon } from "@/components/icon";
import styles from "./totems.module.css";

export type Totem = { id: number; name: string; owner: string; destination: string; state: string };
type Group = { id: string; name: string; owner: string; destination: string; members: Totem[] };
const ungroupedId = "ungrouped";
const normalize = (value: string) => value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");

export function TotemTable({groups, ungrouped, isAdmin}: {groups: Group[]; ungrouped: Totem[]; isAdmin: boolean}) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState("");
  const [expanded, setExpanded] = useState(() => new Set([groups[0]?.id ?? ungroupedId, ungroupedId]));
  const [foldedResults, setFoldedResults] = useState(new Set<string>());
  const sections = ungrouped.length ? [...groups, {id: ungroupedId, name: "Sin grupo", owner: "", destination: "", members: ungrouped}] : groups;
  const all = sections.flatMap(group => group.members);
  const states = Array.from(new Set(all.map(tag => tag.state))).sort((a,b) => a.localeCompare(b,"es"));
  const text = normalize(query);
  const filtering = Boolean(text || state);
  const results = sections.map(group => {
    const matchGroup = normalize(group.name).includes(text);
    const members = group.members.filter(tag => (!state || tag.state === state) && (matchGroup || normalize(tag.name).includes(text)));
    return {group, members, matchGroup, open: filtering ? !foldedResults.has(group.id) : expanded.has(group.id)};
  }).filter(({group, members, matchGroup}) => members.length || (!group.members.length && !state && matchGroup));
  function toggle(id: string) {
    const update = filtering ? setFoldedResults : setExpanded;
    update(previous => {
      const next = new Set(previous);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  return <>
    <div className={styles.tools}>
      <label className={styles.search}><Icon name="search"/>
        <input type="search" aria-label="Buscar grupo o NFC" placeholder="Buscar grupo o NFC…" value={query}
          onChange={e => {setQuery(e.target.value); setFoldedResults(new Set());}}/>
      </label>
      <label className={styles.filter}><Icon name="filter"/>
        <select aria-label="Filtrar por estado" value={state} onChange={e => {setState(e.target.value); setFoldedResults(new Set());}}>
          <option value="">Estado</option>{states.map(value => <option key={value}>{value}</option>)}
        </select><Icon name="chevron" className={styles.down}/>
      </label>
    </div>
    <div className={styles.frame}><table className={styles.table} aria-label="Inventario de tótems">
      <thead><tr><th scope="col">Tótem</th><th scope="col" className={styles.destination}>Destino</th><th scope="col">Estado</th><th scope="col"><span className="sr-only">Acciones</span></th></tr></thead>
      {results.map(({group, members, open}) => {
        const grouped = group.id !== ungroupedId;
        const id = `totems-${group.id}`;
        return <Fragment key={group.id}>
          <tbody><tr><th scope="row" colSpan={4} className={styles.groupCell}><div className={styles.groupLine}>
            <button type="button" onClick={() => toggle(group.id)} aria-expanded={open} aria-controls={id} className={styles.toggle}>
              <Icon name="chevron" className={styles.caret}/><Icon name={grouped ? "folder" : "tag"}/>
              <span className={styles.groupName}>{group.name}{isAdmin && grouped && <small>{group.owner}</small>}</span>
              <span className={styles.count} aria-label={`${members.length} NFC`}>{members.length}</span>
            </button>
            {grouped && <Link className={styles.edit} href={`/panel/totems/grupos/${group.id}`} aria-label={`Editar grupo ${group.name}`}><Icon name="edit"/>Editar grupo</Link>}
          </div></th></tr></tbody>
          <tbody id={id} hidden={!open} aria-label={`NFC de ${group.name}`}>
            {open && (members.length ? members.map(tag => {
              const destination = grouped ? group.destination : tag.destination;
              return <tr key={tag.id} className={styles.row}>
                <th scope="row"><div className={styles.identity}>
                  {grouped && <i className={styles.branch} aria-hidden="true"/>}<Icon name="tag" className={styles.tagIcon}/>
                  <div><Link className={styles.name} href={`/panel/${tag.id}`}>{tag.name}</Link>
                    {isAdmin && !grouped && <small>{tag.owner}</small>}
                    <small className={styles.mobileDestination}>{destination}</small></div>
                </div></th>
                <td className={styles.destination}>{destination}</td>
                <td><span className={styles.badge} data-state={tag.state}>{tag.state}</span></td>
                <td><DisclosureMenu className={styles.menu} label={`Acciones de ${tag.name}`} trigger={<Icon name="more"/>}>
                  <Link href={`/panel/${tag.id}`}><Icon name="info"/>Ver detalle</Link>
                  <Link href={`/panel/${tag.id}/editar`}><Icon name="edit"/>Editar NFC</Link>
                </DisclosureMenu></td>
              </tr>;
            }) : <tr><td colSpan={4} className={styles.empty}>Este grupo aún no tiene NFC.</td></tr>)}
          </tbody>
        </Fragment>;
      })}
      {!results.length && <tbody><tr><td colSpan={4} className={styles.empty}>No hay tótems que coincidan con los filtros.</td></tr></tbody>}
    </table></div>
    <p className={styles.visible} role="status">{results.reduce((n,r) => n + (r.open ? r.members.length : 0),0)} de {all.length} NFC visibles</p>
  </>;
}
