"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePanelAccount } from "@/lib/auth";
import { parseDestination } from "@/lib/destinations";
import { getSiteUrl } from "@/lib/env";
import { groupIdPattern, groupOptionsPath } from "@/lib/nfc-groups";
import { readButtons } from "@/lib/nfc-options";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { parseName } from "@/lib/urls";
import { parseId, parseUserId } from "@/lib/validation";
import type { ActionState } from "@/lib/types";

export async function saveGroup(id: string, owner: string, revision: number, dissolve: boolean, _state: ActionState, form: FormData): Promise<ActionState> {
  const { user, isAdmin } = await requirePanelAccount();
  try {
    if (!groupIdPattern.test(id) || parseUserId(owner) !== owner || (!isAdmin && user.id !== owner)) throw new Error("Grupo no disponible.");
    if (dissolve && form.get("confirmar") !== "on") throw new Error("Confirma que quieres disolver el grupo.");
    const type = form.get("destination_type");
    const destination = dissolve ? null : type === "options"
      ? { destination_type: "options", destination_url: groupOptionsPath(id), buttons: readButtons(form, getSiteUrl()) }
      : { ...parseDestination(type, form.get("destination"), getSiteUrl()), buttons: [] };
    const { error } = await createSupabaseServiceClient().rpc("save_nfc_group", {
      actor: user.id, target: owner, group_key: id, expected_revision: revision, dissolve,
      title: dissolve ? null : parseName(form.get("name")), kind: destination?.destination_type ?? null,
      url: destination?.destination_url ?? null, buttons: destination?.buttons ?? [],
      members: dissolve ? [] : form.getAll("nfc").map(value => parseId(String(value))),
    });
    if (error) {
      if (error.message.includes("Stale group") || error.message.includes("Invalid members")) {
        return { error: "El grupo o sus integrantes cambiaron. Recarga la página y revisa tu selección." };
      }
      return { error: "No pudimos guardar el grupo. Comprueba el destino y que la cuenta esté activa." };
    }
  } catch (error) { return { error: error instanceof Error ? error.message : "No pudimos guardar el grupo." }; }
  revalidatePath("/panel", "layout");
  redirect(dissolve ? "/panel/totems" : `/panel/totems/grupos/${id}?guardado=1`);
}
