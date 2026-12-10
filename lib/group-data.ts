import "server-only";
import { notFound } from "next/navigation";
import { requirePanelAccount } from "./auth";
import { groupIdPattern } from "./nfc-groups";
import type { NfcGroup } from "./types";

export async function getGroup(id: string) {
  if (!groupIdPattern.test(id)) notFound();
  const { supabase } = await requirePanelAccount();
  const { data, error } = await supabase.from("nfc_groups").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error("No pudimos cargar el grupo.");
  if (!data) notFound();
  return data as NfcGroup;
}

export type GroupTag = { id: number; name: string; group_id: string | null; total_taps: number };

export async function getOwnerTags(owner: string) {
  const { supabase } = await requirePanelAccount();
  const tags: GroupTag[] = [];
  let last = 0;
  while (true) {
    const { data, error } = await supabase.from("nfc_link_summaries").select("id,name,group_id,total_taps")
      .eq("owner_id", owner).gt("id", last).order("id").limit(500);
    if (error) throw new Error("No pudimos cargar las etiquetas del cliente.");
    if (!data?.length) break;
    tags.push(...data as GroupTag[]);
    last = data[data.length - 1].id;
    if (data.length < 500) break;
  }
  return tags.sort((a,b) => a.name.localeCompare(b.name, "es", { numeric: true }) || a.id-b.id);
}

type InventoryGroup = Pick<NfcGroup, "id" | "owner_id" | "name" | "destination_type">;

export async function getInventoryGroups(): Promise<InventoryGroup[]> {
  const { supabase } = await requirePanelAccount();
  const groups: InventoryGroup[] = [];
  let cursor: string | undefined;
  while (true) {
    let query = supabase.from("nfc_groups").select("id,owner_id,name,destination_type").order("id").limit(500);
    if (cursor) query = query.gt("id", cursor);
    const { data, error } = await query;
    if (error || !data) throw new Error("No pudimos cargar los grupos.");
    groups.push(...data);
    if (data.length < 500) break;
    cursor = data[data.length - 1].id;
  }
  return groups.sort((a,b) => a.name.localeCompare(b.name, "es", {numeric:true}) || a.id.localeCompare(b.id));
}
