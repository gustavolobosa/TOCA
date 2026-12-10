"use server";

import { randomBytes } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin, requirePanelAccount } from "@/lib/auth";
import { getNfc } from "@/lib/data";
import { parseDestination } from "@/lib/destinations";
import { readButtons } from "@/lib/nfc-options";
import { getSiteUrl } from "@/lib/env";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseName } from "@/lib/urls";
import { parseId, parseUserId } from "@/lib/validation";

function formError(path: string, error: unknown): never {
  const message = error instanceof Error ? error.message : "No pudimos guardar los cambios.";
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

function destinationFields(form: FormData, slug: string) {
  const type = form.get("destination_type");
  if (type === "options") return { kind: "options", url: `/opciones/${slug}`, buttons: readButtons(form, getSiteUrl()) };
  const destination = parseDestination(type, form.get("destination"), getSiteUrl());
  return { kind: destination.destination_type, url: destination.destination_url };
}

export async function createNfcLink(formData: FormData) {
  const { user } = await requireAdmin();

  try {
    const name = parseName(formData.get("name"));
    const slug = randomBytes(12).toString("base64url");
    const { error } = await createSupabaseServiceClient().rpc("create_nfc", {
      actor: user.id, target: parseUserId(formData.get("owner_id")), title: name,
      tag_slug: slug, ...destinationFields(formData, slug),
    });

    if (error) throw new Error("No pudimos crear el NFC. Comprueba que el propietario esté activo.");
  } catch (error) {
    formError("/panel/nuevo", error);
  }

  revalidatePath("/panel/actividad");
  revalidatePath("/panel/totems");
  redirect("/panel/totems?created=1");
}

export async function updateNfcLink(id: number, formData: FormData) {
  const { user } = await requirePanelAccount();
  parseId(id);
  const link = await getNfc(id);

  try {
    const name = parseName(formData.get("name"));
    if ((formData.get("group_id") || null) !== (link.group_id ?? null)) throw new Error("La agrupación del NFC cambió. Recarga la página.");
    const fields = link.group_id ? { kind: null, url: null } : destinationFields(formData, link.slug);
    const { error } = await createSupabaseServiceClient().rpc("update_nfc", {
      actor: user.id, tag_id: id, title: name, ...fields, active: null,
    });

    if (error) throw new Error("No pudimos guardar. La cuenta debe estar activa; configura un destino nuevo si el NFC tiene una configuración pendiente.");
  } catch (error) {
    formError(`/panel/${id}/editar`, error);
  }

  revalidatePath("/panel/actividad");
  revalidatePath("/panel/totems");
  revalidatePath(`/panel/${id}`);
  redirect("/panel/totems?updated=1");
}

export async function setNfcLinkActive(id: number, nextActive: boolean) {
  const { user } = await requirePanelAccount();
  const link = await getNfc(parseId(id));
  if (typeof nextActive !== "boolean") throw new Error("Estado no válido.");
  if (link.requires_configuration && nextActive) redirect(`/panel/${id}/editar`);
  const { error } = await createSupabaseServiceClient().rpc("update_nfc", {
    actor: user.id, tag_id: id, title: null, kind: null, url: null, active: nextActive,
  });

  if (error) {
    return { error: "No pudimos cambiar el estado. Intenta de nuevo." };
  }

  revalidatePath("/panel/actividad");
  revalidatePath("/panel/totems");
  return {};
}

export async function signOut() {
  // Salir también debe funcionar con una cuenta desactivada.
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/ingresar");
}
