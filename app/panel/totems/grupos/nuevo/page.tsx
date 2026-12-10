import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePanelAccount } from "@/lib/auth";
import { getProfiles } from "@/lib/data";
import { getOwnerTags } from "@/lib/group-data";
import { GroupForm } from "../group-form";

export default async function NewGroupPage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { user, isAdmin, profile } = await requirePanelAccount();
  const { cliente } = await searchParams;
  const profiles = isAdmin ? (await getProfiles()).filter(p => p.is_active) : [profile];
  const owner = isAdmin ? cliente : user.id;
  const selected = profiles.find(p => p.id === owner);
  if (owner && !selected) notFound();
  return <main className="form-page" id="main-content">
    <Link className="back-link" href="/panel/totems">Volver a Tótems</Link>
    <div className="form-heading"><h1>Crear grupo de NFC</h1>{selected && <p>{selected.name}</p>}</div>
    {selected ? <GroupForm id={randomUUID()} owner={selected.id} tags={await getOwnerTags(selected.id)} /> :
      <form className="editor-card form-stack" action="/panel/totems/grupos/nuevo"><label>Cliente<select name="cliente" required defaultValue="">
        <option disabled value="">Elige un cliente</option>{profiles.map(p => <option value={p.id} key={p.id}>{p.name} · {p.email}</option>)}
      </select></label><button className="button button-primary" type="submit">Continuar</button></form>}
  </main>;
}
