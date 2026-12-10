import "server-only";
import { requirePanelAccount } from "@/lib/auth";
import type { FloorDrawing, FloorTag } from "./types";

export async function getFloorTags(): Promise<(FloorTag & {owner: string})[]> {
  const { supabase, isAdmin, profile } = await requirePanelAccount();
  const tags: (FloorTag & {owner: string})[] = [];
  const now = Date.now();
  let after = 0;
  while (true) {
    let query = supabase.from("nfc_links")
      .select("owner_id,id,name,slug,is_active,requires_configuration,awaiting_first_payment,billing_blocked,billing_expires_at,group_id,nfc_groups(name),destination_type,destination_url,option_buttons,floor_x,floor_y")
      .gt("id", after).order("id").limit(500);
    if (!isAdmin) query = query.eq("owner_id", profile.id);
    const { data, error } = await query;
    if (error) throw new Error("No pudimos cargar el plano.");
    if (!data?.length) break;
    for (const row of data) {
      const group = Array.isArray(row.nfc_groups) ? row.nfc_groups[0] : row.nfc_groups;
      const unpaid = row.billing_blocked || (row.billing_expires_at && Date.parse(row.billing_expires_at) <= now);
      tags.push({ owner: row.owner_id, id: row.id, name: row.name, slug: row.slug, groupId: row.group_id, groupName: group?.name ?? null,
        state: row.awaiting_first_payment ? "Pendiente de pago" : unpaid ? "Sin vigencia de pago" : row.is_active ? "Activo" : "Pausado",
        position: row.floor_x === null ? null : { x: row.floor_x, y: row.floor_y }, needsConfiguration: row.requires_configuration,
        type: row.destination_type, url: row.destination_url, options: (row.option_buttons ?? []),
      });
    }
    if (data.length < 500) break;
    after = data[data.length - 1].id;
  }
  return tags.sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }) || a.id - b.id);
}

export async function getFloorDrawings(): Promise<Record<string, FloorDrawing>> {
  const { supabase, isAdmin, profile } = await requirePanelAccount();
  const drawings: Record<string, FloorDrawing> = {};
  let cursor: string | undefined;

  while (true) {
    let query = supabase.from("nfc_floor_drawings").select("owner_id,revision,shapes").order("owner_id").limit(500);
    if (!isAdmin) query = query.eq("owner_id", profile.id);
    if (cursor) query = query.gt("owner_id", cursor);
    const { data, error } = await query;
    if (error || !data) throw new Error("No pudimos cargar las figuras.");
    for (const row of data) drawings[row.owner_id] = { revision: row.revision, shapes: row.shapes };
    if (data.length < 500) return drawings;
    cursor = data[data.length - 1].owner_id;
  }
}
