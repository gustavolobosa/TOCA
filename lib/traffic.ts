import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { requirePanelAccount } from "@/lib/auth";
import { destinationLabel } from "@/lib/destinations";
import { emptyBucket, type DayBucket } from "@/lib/activity-distribution";
import type { NfcLinkSummary, RedirectEvent } from "@/lib/types";

const chileTime = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
});

function firstDestination(event: RedirectEvent) {
  if (event.destination_type === "generic") {
    try { return new URL(event.destination_url).hostname || "Enlace genérico"; }
    catch { return "Enlace genérico"; }
  }
  return destinationLabel(event.destination_type);
}

export async function getTraffic(month: string, today: string, withOptionClicks = true) {
  const { supabase, isAdmin, user } = await requirePanelAccount();
  const cutoff = new Date().toISOString();
  const recordsByOwner: Record<string, Record<string, DayBucket>> = {};
  const ownerByTag = new Map<number, string>();
  const links: NfcLinkSummary[] = [];
  const monthly = new Map<number, number>();
  let firstDate: string | null = null;
  let error = false;
  try {
    let afterLink = 0;
    while (true) {
      const result = await supabase.from("nfc_link_summaries").select("*")
        .gt("id", afterLink).order("id").limit(500);
      if (result.error || !result.data) throw new Error("Error al leer los NFC");
      links.push(...result.data as NfcLinkSummary[]);
      if (result.data.length < 500) break;
      afterLink = result.data[result.data.length - 1].id;
    }
    for (const link of links) ownerByTag.set(link.id, link.owner_id);
    let afterEvent = 0;
    while (ownerByTag.size) {
      const result = await supabase.from("redirect_events")
        .select("id,nfc_link_id,created_at,destination_type,destination_url")
        .lte("created_at", cutoff).gt("id", afterEvent).order("id").limit(500);
      if (result.error || !result.data) throw new Error("Error al leer las aperturas");
      for (const event of result.data as RedirectEvent[]) {
        const owner = ownerByTag.get(event.nfc_link_id);
        if (!owner) continue;
        const parts = chileTime.formatToParts(new Date(event.created_at));
        const date = parts.filter(p => p.type === "year" || p.type === "month" || p.type === "day").map(p => p.value).join("-");
        const hour = Number(parts.find(p => p.type === "hour")!.value);
        if (date > today) continue;
        if (!firstDate || date < firstDate) firstDate = date;
        const records = recordsByOwner[owner] ??= {};
        const day = records[date] ??= emptyBucket();
        // La clave con prefijo también admite dominios que coinciden con nombres de propiedades.
        const destination = "dest:" + firstDestination(event);
        day.total++;
        day.hours[hour]++;
        day.destinations[destination] = (day.destinations[destination] ?? 0) + 1;
        day.tags[event.nfc_link_id] = (day.tags[event.nfc_link_id] ?? 0) + 1;
        if (date.startsWith(month)) monthly.set(event.nfc_link_id, (monthly.get(event.nfc_link_id) ?? 0) + 1);
      }
      if (result.data.length < 500) break;
      afterEvent = result.data[result.data.length - 1].id;
    }
  } catch { error = true; }
  let clicksError = false;
  if (withOptionClicks && !error && firstDate) {
    try {
      const service = createSupabaseServiceClient();
      let cursor = 0;
      while (true) {
        // La tabla de clics solo admite lecturas de servidor. Restringir también el dueño en la consulta.
        let query = service.from("nfc_option_clicks")
          .select("id,nfc_link_id,created_at,title,destination_type,nfc_links!inner(owner_id)")
          .gte("created_at", firstDate + " 00:00:00 America/Santiago").lte("created_at", cutoff)
          .gt("id", cursor).order("id").limit(500);
        if (!isAdmin) query = query.eq("nfc_links.owner_id", user.id);
        const { data, error: readError } = await query;
        if (readError || !data) throw new Error("Error al leer los clics");
        for (const click of data) {
          const owner = ownerByTag.get(click.nfc_link_id);
          if (!owner) continue;
          const date = chileTime.format(new Date(click.created_at)).slice(0, 10);
          if (date > today) continue;
          const records = recordsByOwner[owner] ??= {};
          const day = records[date] ??= emptyBucket();
          const key = JSON.stringify([click.title, destinationLabel(click.destination_type)]);
          day.buttonClicks[key] = (day.buttonClicks[key] ?? 0) + 1;
        }
        if (data.length < 500) break;
        cursor = data[data.length - 1].id;
      }
    } catch { clicksError = true; }
  }
  const rows = links.map(link => ({ ...link, visits: monthly.get(link.id) ?? 0 }))
    .sort((a,b) => a.name.localeCompare(b.name, "es", { numeric: true }) || a.id - b.id);
  const names: Record<number, string> = {};
  const counts = new Map<string, number>();
  for (const link of rows) counts.set(link.name, (counts.get(link.name) ?? 0) + 1);
  for (const link of rows) names[link.id] = counts.get(link.name)! > 1 ? `${link.name} · ${link.slug.slice(-4)}` : link.name;
  return { rows, names, recordsByOwner, error, clicksError };
}
