import Link from "next/link";
import { notFound } from "next/navigation";
import { getFloorTags } from "../plano/data";
import { TrafficChart } from "@/components/traffic-chart";
import styles from "@/components/traffic-chart.module.css";
import { NfcRow } from "@/components/nfc-row";
import { VisitsRealtime } from "@/components/visits-realtime";
import { requirePanelAccount } from "@/lib/auth";
import { getProfiles } from "@/lib/data";
import { getTraffic } from "@/lib/traffic";
import { statsStartDay } from "@/lib/format";
import { parsePage } from "@/lib/validation";
import { getSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function ActivityPage({ searchParams }: {
  searchParams: Promise<{ created?: string; updated?: string; error?: string; page?: string; mes?: string; vista?: string; cliente?: string }>;
}) {
  const [query, { isAdmin, profile }] = await Promise.all([searchParams, requirePanelAccount()]);
  let page: number;
  try { page = parsePage(query.page); } catch { notFound(); }
  const today = statsStartDay(new Date(), 1);
  const currentMonth = today.slice(0, 7);
  const month = query.mes ?? currentMonth;
  if (typeof month !== "string" || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month) || month > currentMonth) notFound();
  const managing = query.vista === "nfc" || page > 0;
  const ownerId = isAdmin ? (query.cliente ?? "") : profile.id;
  if (!isAdmin && query.cliente && query.cliente !== ownerId) notFound();
  const [data, owners, floorTags] = await Promise.all([
    getTraffic(month, today, !managing),
    isAdmin ? getProfiles() : Promise.resolve([]),
    !managing && ownerId ? getFloorTags(ownerId).catch(() => null) : Promise.resolve([]),
  ]);
  const owner = isAdmin ? owners.find(item => item.id === ownerId) : profile;
  if (ownerId && !owner) notFound();
  const href = (targetMonth: string, targetPage = 0, list = false) => {
    const params = new URLSearchParams();
    if (targetMonth !== currentMonth) params.set("mes", targetMonth);
    if (list) params.set("vista", "nfc");
    if (targetPage) params.set("page", String(targetPage));
    return params.size ? `/panel/actividad?${params}` : "/panel/actividad";
  };
  const rows = data.rows.slice(page * 50, page * 50 + 50);
  const siteUrl = getSiteUrl();
  const pageUrl = (value: number) => href(month, value, true);
  return <main className={`panel-main ${styles.activity}`} id="main-content">
    <VisitsRealtime />
    {!managing && <TrafficChart context={isAdmin ? "Todos los comercios" : profile.name} today={today}
      floor={{ owner: ownerId, name: owner?.name ?? "", clients: owners.map(({id,name}) => ({id,name})), isAdmin, tags: floorTags ?? [], loadError: floorTags === null, siteUrl }}
      names={data.names} records={data.records} firstDate={data.firstDate}
      linkCount={data.rows.length} error={data.error} clicksError={data.clicksError} />}
      {query.created && <p className="notice success" role="status">Enlace creado. Ya puedes copiarlo a NFC Tools.</p>}
      {query.updated && <p className="notice success" role="status">Cambios guardados.</p>}
      {query.error && <p className="notice error" role="alert">{query.error}</p>}
    {managing && <section>
      <Link className="back-link" href={href(month)}>Volver a Actividad</Link>
      <header className="panel-heading"><h1>Administrar NFC</h1>{isAdmin && <Link className="button button-primary" href="/panel/nuevo">Agregar NFC</Link>}</header>
      {data.error && <p role="alert">No pudimos cargar los NFC.</p>}
      {!data.error && (rows.length ? <>
        <div className="nfc-columns" aria-hidden="true"><span>{isAdmin ? "Nombre / Propietario" : "Nombre"}</span><span>Destino actual</span><span>Visitas del mes</span><span>Estado</span><span /></div>
        <div className="link-list">{rows.map(link => <NfcRow key={link.id} link={link} owner={isAdmin ? owners.find(owner => owner.id === link.owner_id)?.name ?? "Sin perfil" : undefined} tocaUrl={`${siteUrl}/t/${link.slug}`} />)}</div>
      </> : <div className="empty-state"><h3>{data.rows.length === 0 ? "Todavía no tienes NFC" : "No hay NFC en esta página"}</h3>
        <p>{data.rows.length === 0 ? isAdmin ? "Agrega un NFC y asígnalo a su propietario." : "Tus NFC aparecerán aquí cuando se confirme el pago de tu compra." : "Vuelve a la primera página para ver tus NFC."}</p>
        {data.rows.length > 0 && <Link className="text-button" href={pageUrl(0)}>Ver primera página</Link>}
      </div>)}
      <nav className="pagination" aria-label="Páginas de NFC">
        {page > 0 && <Link href={pageUrl(page - 1)}>Anterior</Link>}
        {(page + 1) * 50 < data.rows.length && <Link href={pageUrl(page + 1)}>Siguiente</Link>}
      </nav>
    </section>}
  </main>;
}
