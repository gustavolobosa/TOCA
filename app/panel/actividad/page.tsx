import Link from "next/link";
import { notFound } from "next/navigation";
import { TrafficChart } from "@/components/traffic-chart";
import { NfcRow } from "@/components/nfc-row";
import { VisitsRealtime } from "@/components/visits-realtime";
import { requirePanelAccount } from "@/lib/auth";
import { getProfiles } from "@/lib/data";
import { adjacentMonth, getJourney, getTraffic } from "@/lib/traffic";
import { statsStartDay } from "@/lib/format";
import { parsePage } from "@/lib/validation";
import { getSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function ActivityPage({ searchParams }: {
  searchParams: Promise<{ created?: string; updated?: string; error?: string; page?: string; mes?: string; vista?: string }>;
}) {
  const [query, { isAdmin, profile }] = await Promise.all([searchParams, requirePanelAccount()]);
  let page: number;
  try { page = parsePage(query.page); } catch { notFound(); }
  const today = statsStartDay(new Date(), 1);
  const currentMonth = today.slice(0, 7);
  const month = query.mes ?? currentMonth;
  if (typeof month !== "string" || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month) || month > currentMonth) notFound();
  const [data, owners] = await Promise.all([getTraffic(month, today), isAdmin ? getProfiles() : Promise.resolve([])]);
  const journey = data.error ? null : await getJourney(month, data).catch(() => null);
  const href = (targetMonth: string, targetPage = 0) => {
    const params = new URLSearchParams();
    if (targetMonth !== currentMonth) params.set("mes", targetMonth);
    if (targetPage) params.set("page", String(targetPage));
    return params.size ? `/panel/actividad?${params}` : "/panel/actividad";
  };
  const rows = data.rows.slice(page * 50, page * 50 + 50);
  const siteUrl = getSiteUrl();
  const pageUrl = (value: number) => href(month, value);
  return <main className="panel-main" id="main-content">
    <VisitsRealtime />
    <TrafficChart title={isAdmin ? "Actividad" : profile.name} month={month} today={today}
      days={data.days} total={data.total} active={data.active} linkCount={data.rows.length} error={data.error}
      initialShowJourney={query.vista === "destinos"} journey={journey}
      previousHref={month > "1000-01" ? href(adjacentMonth(month, -1)) : null}
      nextHref={month < currentMonth ? href(adjacentMonth(month, 1)) : null} />
    <section className="nfc-section" aria-labelledby="nfc-title">
      <div className="panel-heading"><h2 id="nfc-title">NFC</h2>{isAdmin && <Link className="button button-primary" href="/panel/nuevo">Agregar NFC</Link>}</div>
      {query.created && <p className="notice success" role="status">Enlace creado. Ya puedes copiarlo a NFC Tools.</p>}
      {query.updated && <p className="notice success" role="status">Cambios guardados.</p>}
      {query.error && <p className="notice error" role="alert">{query.error}</p>}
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
    </section>
  </main>;
}
