import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { getGroup, getOwnerTags } from "@/lib/group-data";
import { GroupForm, GroupUsage } from "../group-form";
import { saveGroup } from "../actions";

export default async function EditGroupPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ guardado?: string }> }) {
  const group = await getGroup((await params).id);
  const tags = await getOwnerTags(group.owner_id);
  return <main className="form-page" id="main-content">
    <Link className="back-link" href="/panel/totems">Volver a Tótems</Link>
    <div className="form-heading"><h1>{group.name}</h1><p>El destino y los botones se editan aquí para todas las etiquetas del grupo.</p></div>
    {(await searchParams).guardado && <p className="notice success" role="status">Grupo guardado.</p>}
    <GroupUsage tags={tags.filter(tag => tag.group_id === group.id)} />
    <GroupForm key={group.revision} group={group} id={group.id} owner={group.owner_id} tags={tags} />
    <details className="history-section"><summary>Disolver grupo</summary>
      <ActionForm action={saveGroup.bind(null, group.id, group.owner_id, group.revision, true)} label="Disolver grupo">
        <label className="checkbox-label"><input type="checkbox" name="confirmar" required />Quitar el grupo y conservar su destino en cada NFC.</label>
      </ActionForm>
    </details>
  </main>;
}
