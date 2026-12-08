import "server-only";
import { createHash } from "node:crypto";
import { requirePanelAccount } from "@/lib/auth";
import { destinationLabel } from "@/lib/destinations";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import type { EventDestinationType, NfcLinkSummary } from "@/lib/types";

type DailyStat = { nfc_link_id: number; day: string; destination_type: EventDestinationType; visits: number };
export type CalendarDay = { date: string; total: number; tags: { id: number; name: string; uses: number }[] };
export type Journey = { options: number; direct: number; destinations: { key: string; label: string; clicks: number; direct: number }[] };

export function adjacentMonth(month: string, offset: number) {
  const date = new Date(`${month}-01T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}

export async function getTraffic(month: string, today: string) {
  const { supabase } = await requirePanelAccount();
  const since = `${month}-01`;
  const nextMonth = adjacentMonth(month, 1);
  const last = new Date(`${nextMonth}-01T12:00:00Z`);
  last.setUTCDate(0);
  const days: CalendarDay[] = Array.from({ length: last.getUTCDate() }, (_, i) => ({
    date: `${month}-${String(i + 1).padStart(2, "0")}`, total: 0, tags: [],
  }));
  const lastDay = days[days.length - 1].date;
  const until = lastDay < today ? lastDay : today;
  const links: NfcLinkSummary[] = [], stats: DailyStat[] = [];
  let error = false;
  try {
    // Límites del MVP para las vistas existentes de resúmenes y estadísticas diarias.
    let count = 1;
    while (links.length < count) {
      const result = await supabase.from("nfc_link_summaries").select("*", { count: "exact" })
        .order("id").range(links.length, links.length + 499);
      if (result.error || result.count === null || result.count > 1000 || (!result.data?.length && result.count > links.length)) throw new Error();
      count = result.count;
      links.push(...(result.data ?? []) as NfcLinkSummary[]);
    }
    count = links.length ? 1 : 0;
    while (stats.length < count) {
      const result = await supabase.from("nfc_daily_stats").select("nfc_link_id,day,destination_type,visits", { count: "exact" })
        .gte("day", since).lte("day", until)
        .order("nfc_link_id").order("day").order("destination_type").range(stats.length, stats.length + 499);
      if (result.error || result.count === null || result.count > 25000 || (!result.data?.length && result.count > stats.length)) throw new Error();
      count = result.count;
      stats.push(...(result.data ?? []) as DailyStat[]);
    }
  } catch { error = true; }

  const rows = links.map(link => ({ ...link, visits: 0 })).sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }) || a.id - b.id);
  const byId = new Map(rows.map(link => [link.id, link]));
  const names = new Set<string>(), duplicateNames = new Set<string>();
  for (const link of rows) {
    if (names.has(link.name)) duplicateNames.add(link.name);
    names.add(link.name);
  }
  const perDay = days.map(() => new Map<number, number>());
  const perType = new Map<EventDestinationType, number>();
  let total = 0;
  for (const stat of stats) {
    const link = byId.get(stat.nfc_link_id);
    if (!link) continue;
    const index = Number(stat.day.slice(8)) - 1;
    const amount = Number(stat.visits);
    if (days[index]?.date !== stat.day || !Number.isSafeInteger(amount) || amount < 0 || !Number.isSafeInteger(total + amount)) {
      error = true;
      break;
    }
    link.visits += amount;
    total += amount;
    days[index].total += amount;
    perDay[index].set(link.id, (perDay[index].get(link.id) ?? 0) + amount);
    perType.set(stat.destination_type, (perType.get(stat.destination_type) ?? 0) + amount);
  }
  days.forEach((day, index) => {
    day.tags = Array.from(perDay[index], ([id, uses]) => {
      const link = byId.get(id)!;
      return { id, name: duplicateNames.has(link.name) ? `${link.name} · ${link.slug.slice(-4)}` : link.name, uses };
    }).sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name, "es", { numeric: true }));
  });
  return { days, rows, perType, total, error, active: rows.filter(link => link.visits > 0).length };
}

// Las etiquetas autorizadas proceden de RLS,
// y la consulta privilegiada vuelve a comprobar el propietario en la misma lectura.
export async function getJourney(month: string, traffic: Awaited<ReturnType<typeof getTraffic>>): Promise<Journey> {
  const { supabase, isAdmin, user } = await requirePanelAccount();
  const options = traffic.perType.get("options") ?? 0;
  const direct = traffic.total - options;
  const destinations = new Map<string, { label: string; clicks: number; direct: number; titles: Map<string, number> }>();
  const visible = new Set(traffic.rows.map(row => row.id));
  const start = `${month}-01 00:00:00 America/Santiago`;
  const end = `${adjacentMonth(month, 1)}-01 00:00:00 America/Santiago`;
  function entry(type: EventDestinationType, url = "") {
    const key = type === "generic" ? `url:${url}` : type;
    let item = destinations.get(key);
    if (!item) {
      let label = destinationLabel(type);
      if (type === "generic") {
        try { label = new URL(url).hostname; } catch { /* Enlaces heredados. */ }
      }
      item = { label, direct: 0, clicks: 0, titles: new Map() };
      destinations.set(key, item);
    }
    return item;
  }
  for (const [type, visits] of traffic.perType) {
    if (type !== "options" && type !== "generic") entry(type).direct = visits;
  }
  if (traffic.perType.get("generic")) {
    let after = 0;
    while (true) {
      const { data, error } = await supabase.from("redirect_events").select("id,nfc_link_id,destination_url")
        .eq("destination_type", "generic").gte("created_at", start).lt("created_at", end)
        .gt("id", after).order("id").limit(500);
      if (error) throw error;
      if (!data?.length) break;
      for (const row of data) if (visible.has(row.nfc_link_id)) entry("generic", row.destination_url).direct++;
      after = data[data.length - 1].id;
    }
  }
  if (visible.size) {
    const service = createSupabaseServiceClient();
    let after = 0;
    while (true) {
      let query = service.from("nfc_option_clicks").select("id,nfc_link_id,destination_type,destination_url,title,nfc_links!inner(owner_id)")
        .gte("created_at", start).lt("created_at", end).gt("id", after).order("id").limit(500);
      if (!isAdmin) query = query.eq("nfc_links.owner_id", user.id);
      const { data, error } = await query;
      if (error) throw error;
      if (!data?.length) break;
      for (const row of data) {
        if (!visible.has(row.nfc_link_id)) continue;
        const item = entry(row.destination_type, row.destination_url);
        item.clicks++;
        if (row.destination_type === "generic") item.titles.set(row.title, (item.titles.get(row.title) ?? 0) + 1);
      }
      after = data[data.length - 1].id;
    }
  }
  return { options, direct, destinations: Array.from(destinations, ([key, item]) => ({
    key: createHash("sha256").update(key).digest("hex"),
    label: Array.from(item.titles).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"))[0]?.[0] ?? item.label,
    clicks: item.clicks, direct: item.direct,
  })).sort((a, b) => b.clicks + b.direct - a.clicks - a.direct || a.label.localeCompare(b.label, "es")) };
}
