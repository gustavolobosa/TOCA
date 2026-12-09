import Link from "next/link";
import { notFound } from "next/navigation";

import { SubmitButton } from "@/components/submit-button";
import { getGroup } from "@/lib/group-data";
import { getNfc } from "@/lib/data";
import { DestinationFields } from "@/components/destination-fields";

import { updateNfcLink } from "../../actions";

type EditLinkPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
};

export default async function EditLinkPage({ params, searchParams }: EditLinkPageProps) {
  const [{ id: rawId }, { error }] = await Promise.all([
    params,
    searchParams,
  ]);
  const id = Number(rawId);

  if (!Number.isSafeInteger(id) || id < 1) notFound();

  const link = await getNfc(id);
  const group = link.group_id ? await getGroup(link.group_id) : null;
  const action = updateNfcLink.bind(null, id);

  return (
    <main className="form-page" id="main-content">
      <Link className="back-link" href="/panel/actividad">Volver a actividad</Link>
      <div className="form-heading">
        <h1>{link.name}</h1>
        <p className="muted">La URL grabada en la etiqueta no cambia; solo cambia el destino final.</p>
      </div>
      <section className="editor-card">
        {error ? <div className="form-error" role="alert">{error}</div> : null}
        <form action={action} className="form-stack">
          <label>
            Nombre del NFC
            <input defaultValue={link.name} maxLength={100} name="name" required />
          </label>
          {link.requires_configuration && <p className="notice">Este NFC tiene una configuración pendiente. Guarda el primer destino para activarlo si el pago está vigente.</p>}
          {group ? <>
            <input type="hidden" name="group_id" value={group.id} />
            <p>Destino administrado por <Link href={`/panel/grupos/${group.id}`}>{group.name}</Link>.</p>
          </> : <DestinationFields type={link.requires_configuration ? "instagram" : link.destination_type} url={link.requires_configuration ? "" : link.destination_url} buttons={link.option_buttons} />}
          {link.billing_expires_at && <p className="muted">Este NFC también requiere un período pagado vigente. Puedes revisarlo en <Link href="/cuenta/compras">Mis compras</Link>.</p>}
          <div className="form-actions">
            <Link className="button button-secondary" href="/panel/actividad">Cancelar</Link>
            <SubmitButton pendingLabel="Guardando…">Guardar cambios</SubmitButton>
          </div>
        </form>
      </section>
    </main>
  );
}
