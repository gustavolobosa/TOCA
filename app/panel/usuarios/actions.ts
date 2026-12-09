"use server";

import { headers } from "next/headers";
import { assignedMonthlyPrice } from "@/lib/pricing";
import { checkoutMode, checkoutOrigin } from "@/lib/checkout/config";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { parseName } from "@/lib/urls";
import { parseEmail, parsePassword, parseUserId } from "@/lib/validation";
import type { ActionState } from "@/lib/types";

export async function createUser(_state: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireAdmin();
  let name: string, email: string, password: string;
  let assignment;
  try {
    name = parseName(formData.get("name"));
    email = parseEmail(formData.get("email"));
    password = parsePassword(formData.get("password"));
    if (formData.has("assignNfc")) {
      const units = Number(formData.get("quantity"));
      const unitNet = Number(formData.get("unitNet"));
      const mode = checkoutMode();
      if (!assignedMonthlyPrice(units, unitNet)) throw new Error("Revisa la cantidad de NFC y el precio mensual por unidad.");
      if (!mode) throw new Error("Los pagos están deshabilitados en este entorno.");
      if (mode === "production" && email.endsWith("@testuser.com")) throw new Error("Usa un correo real para una suscripción de producción.");
      assignment = { units, monthly_unit_net: unitNet, payment_mode: mode, site_origin: checkoutOrigin((await headers()).get("host")) };
    }
  }
  catch (error) { return { error: (error as Error).message }; }
  const service = createSupabaseServiceClient();
  if (assignment) {
    const { error } = await service.from("checkout_test_attempts").select("admin_assigned", { head: true }).limit(1);
    if (error) return { error: "La asignación de NFC aún no está disponible. Verifica la migración antes de crear la cuenta." };
  }
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) return { error: "No pudimos crear la cuenta. Comprueba que el correo no esté registrado." };
  const profile = { actor: user.id, target: data.user.id, display_name: name, target_email: email };
  const { error: profileError } = assignment
    ? await service.rpc("register_profile_with_nfc", { ...profile, ...assignment })
    : await service.rpc("register_profile", profile);
  if (profileError && assignment) {
    // La respuesta del RPC puede perderse después del commit. El paquete y el perfil se guardan juntos.
    const existing = await service.from("checkout_test_attempts").select("id").eq("user_id", data.user.id)
      .eq("admin_assigned", true).maybeSingle();
    if (existing.error) return { error: "No pudimos verificar la asignación. Revisa la cuenta antes de reintentar." };
    if (!existing.data) {
      // Solo el ID recién creado. Las referencias a perfiles y NFC impiden eliminar una cuenta ya aprovisionada.
      const cleanup = await service.auth.admin.deleteUser(data.user.id);
      return { error: cleanup.error ? "Revisa la cuenta en Auth: no pudimos completar la asignación de NFC." : "No se pudo crear la cuenta con sus NFC. Puedes reintentar." };
    }
  } else if (profileError) return { error: "La cuenta se creó en Auth, pero su acceso quedó bloqueado. Revisa el perfil antes de intentar crearla de nuevo." };
  revalidatePath("/panel/usuarios");
  if (assignment) {
    revalidatePath("/panel/actividad");
    return { success: `Cuenta creada con ${assignment.units} NFC pendientes de pago. Puedes configurar cada destino en el panel.` };
  }
  return { success: "Cuenta creada correctamente." };
}

export async function setUserActive(target: string, active: boolean, _state: ActionState): Promise<ActionState> {
  void _state;
  const { user } = await requireAdmin();
  const id = parseUserId(target);
  if (typeof active !== "boolean" || id === user.id) return { error: "No puedes desactivar al administrador." };
  const { error } = await createSupabaseServiceClient().rpc("set_profile_active", { actor: user.id, target: id, active });
  if (error) return { error: "No pudimos cambiar el estado de la cuenta." };
  revalidatePath("/panel/usuarios"); revalidatePath("/panel/actividad");
  return { success: active ? "Cuenta reactivada. Sus NFC siguen pausados." : "Cuenta desactivada y NFC pausados." };
}
