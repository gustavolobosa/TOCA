"use server";

import { revalidatePath } from "next/cache";
import { requirePanelAccount } from "@/lib/auth";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { parseUserId } from "@/lib/validation";
import { maxCoordinate, maxShapes, shapeKinds, type FloorDrawing, type Move, type Point } from "./types";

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

export async function saveDrawing(owner: string, drawing: FloorDrawing) {
  const { user, isAdmin } = await requirePanelAccount();
  if (parseUserId(owner) !== owner || (!isAdmin && owner !== user.id)) return { error: "Cliente no disponible." };
  if (!drawing || !Number.isSafeInteger(drawing.revision) || drawing.revision < 0 ||
      !Array.isArray(drawing.shapes) || drawing.shapes.length > maxShapes ||
      drawing.shapes.some(shape => !shape || typeof shape.id !== "string" ||
        !/^[a-f0-9-]{36}$/.test(shape.id) || !shapeKinds.includes(shape.kind) || !validPoint(shape) ||
        ![shape.width, shape.height].every(size => Number.isInteger(size) && size >= 4 && size <= maxCoordinate) ||
        (shape.rotation !== undefined && (!Number.isInteger(shape.rotation) || shape.rotation < 0 || shape.rotation >= 360)) ||
        typeof shape.text !== "string" || shape.text.length > 80) ||
      new Set(drawing.shapes.map(shape => shape.id)).size !== drawing.shapes.length) {
    return { error: "Hay una figura inválida." };
  }

  const { data, error } = await createSupabaseServiceClient().rpc("save_nfc_floor_drawing", {
    actor: user.id, target: owner, expected_revision: drawing.revision,
    next_shapes: drawing.shapes.map(({id,kind,x,y,width,height,text,rotation = 0}) => ({id,kind,x,y,width,height,text,rotation})),
  });
  if (error || typeof data !== "number") return { error: error?.message.includes("Drawing conflict")
    ? "El plano cambió en otra sesión. Revisa la versión actual y vuelve a intentarlo."
    : "No pudimos guardar las figuras. Vuelve a intentarlo." };
  revalidatePath("/panel/actividad");
  return { revision: data };
}
