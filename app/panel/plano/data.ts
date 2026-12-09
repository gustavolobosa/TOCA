import "server-only";
import { requirePanelAccount } from "@/lib/auth";
import type { FloorTag } from "./types";

export async function getFloorTags(owner: string): Promise<FloorTag[]> {
  const { supabase } = await requirePanelAccount();
  const tags: FloorTag[] = [];
  const now = Date.now();
  let after = 0;
  while (true) {
    const { data, error } = await supabase.from("nfc_links")
      .select("id,name,slug,is_active,requires_configuration,awaiting_first_payment,billing_blocked,billing_expires_at,group_id,nfc_groups(name),destination_type,destination_url,option_buttons,floor_x,floor_y")
      .eq("owner_id", owner).gt("id", after).order("id").limit(500);
    if (error) throw new Error("No pudimos cargar el plano.");
    if (!data?.length) break;
    for (const row of data) {
      const group = Array.isArray(row.nfc_groups) ? row.nfc_groups[0] : row.nfc_groups;
      const unpaid = row.billing_blocked || (row.billing_expires_at && Date.parse(row.billing_expires_at) <= now);
      tags.push({ id: row.id, name: row.name, slug: row.slug, groupId: row.group_id, groupName: group?.name ?? null,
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
