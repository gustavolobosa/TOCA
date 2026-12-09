"use server";

import { revalidatePath } from "next/cache";
import { requirePanelAccount } from "@/lib/auth";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { parseUserId } from "@/lib/validation";
import { maxCoordinate, type Move, type Point } from "./types";

function validPoint(p: Point | null) {
  return p === null || (p && [p.x, p.y].every(v => Number.isInteger(v) && v >= 0 && v <= maxCoordinate));
}

export async function savePositions(owner: string, moves: Move[]) {
  const { user, isAdmin } = await requirePanelAccount();
  if (parseUserId(owner) !== owner || (!isAdmin && owner !== user.id)) return "Cliente no disponible.";
  if (!Array.isArray(moves) || moves.some(m => !m || !Number.isSafeInteger(m.id) || m.id <= 0 ||
      !validPoint(m.before) || !validPoint(m.after))) return "Hay una posición inválida.";
  const { error } = await createSupabaseServiceClient().rpc("save_nfc_positions", {
    actor: user.id, target: owner, moves: moves.map(m => ({
      id: m.id, old_x: m.before?.x ?? null, old_y: m.before?.y ?? null, x: m.after?.x ?? null, y: m.after?.y ?? null,
    })),
  });
  if (error) return error.message.includes("Layout conflict")
    ? "Otra persona movió una de estas etiquetas. Revisa su posición actual antes de moverla de nuevo."
    : "No pudimos guardar el plano. Vuelve a intentarlo.";
  revalidatePath("/panel/actividad");
  return "";
}
