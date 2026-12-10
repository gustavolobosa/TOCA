import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { DestinationFields } from "@/components/destination-fields";
import type { GroupTag } from "@/lib/group-data";
import type { NfcGroup } from "@/lib/types";
import { saveGroup } from "./actions";

export function GroupForm({ id, owner, group, tags }: { id: string; owner: string; group?: NfcGroup; tags: GroupTag[] }) {
  const available = tags.filter(tag => !tag.group_id || tag.group_id === id);
  return <section className="editor-card">
    <ActionForm action={saveGroup.bind(null, id, owner, group?.revision ?? 0, false)} label={group ? "Guardar cambios" : "Crear grupo"}>
      <label>Nombre del grupo<input name="name" maxLength={100} required defaultValue={group?.name} placeholder="Ej. Mesas de la cafetería" /></label>
      <DestinationFields type={group?.destination_type ?? "options"} url={group?.destination_url} buttons={group?.option_buttons} />
      <fieldset><legend>Etiquetas del grupo</legend>
        <p className="muted">Las etiquetas seleccionadas usarán este destino. Las que retires conservarán su última configuración.</p>
        {available.map(tag => <label className="checkbox-label" key={tag.id}>
          <input type="checkbox" name="nfc" value={tag.id} defaultChecked={tag.group_id === id} /> {tag.name}
        </label>)}
        {!available.length && <p>No hay NFC disponibles para agrupar.</p>}
      </fieldset>
    </ActionForm>
  </section>;
}

export function GroupUsage({ tags }: { tags: GroupTag[] }) {
  return <section className="history-section"><h2>Uso por etiqueta</h2>
    {tags.length ? <div className="table-scroll"><table><thead><tr><th>Etiqueta</th><th>Usos históricos</th><th /></tr></thead>
      <tbody>{tags.map(tag => <tr key={tag.id}><td>{tag.name}</td><td>{Number(tag.total_taps).toLocaleString("es-CL")}</td>
        <td><Link href={`/panel/${tag.id}`}>Ver visitas y clics</Link></td></tr>)}</tbody></table></div> : <p>Este grupo aún no tiene etiquetas.</p>}
  </section>;
}
