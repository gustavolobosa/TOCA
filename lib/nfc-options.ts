import { destinationLabel, parseDestination } from "./destinations.ts";
import type { OptionButton, OptionIcon } from "./types.ts";

export const channelOrder = ["whatsapp", "instagram", "google_review"] as const;
export const iconLabels = { link: "Enlace", book: "Carta o catálogo", calendar: "Reserva", pin: "Ubicación" } satisfies Record<OptionIcon, string>;

export function readButtons(form: FormData, siteUrl?: string): OptionButton[] {
  const buttons: OptionButton[] = [];
  for (const type of channelOrder) {
    if (!form.has(`enable_${type}`)) continue;
    const { destination_url } = parseDestination(type, form.get(type), siteUrl);
    buttons.push({ id: type, type, title: destinationLabel(type), description: "", icon: "link", url: destination_url });
  }
  const ids = new Set<string>();
  for (const id of form.getAll("button_id")) {
    if (typeof id !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) || ids.has(id)) {
      throw new Error("El identificador del enlace no es válido.");
    }
    ids.add(id);
    const title = form.get(`title_${id}`), description = form.get(`description_${id}`), icon = form.get(`icon_${id}`);
    if (typeof title !== "string" || !title.trim() || title.trim().length > 100) throw new Error("Escribe un título de hasta 100 caracteres para cada enlace.");
    if (typeof description !== "string" || description.trim().length > 240) throw new Error("La descripción admite hasta 240 caracteres.");
    if (typeof icon !== "string" || !Object.hasOwn(iconLabels, icon)) throw new Error("Selecciona un ícono para el enlace.");
    const { destination_url } = parseDestination("generic", form.get(`url_${id}`), siteUrl);
    buttons.push({ id, type: "generic", title: title.trim(), description: description.trim(), icon: icon as OptionIcon, url: destination_url });
  }
  if (!buttons.length) throw new Error("Selecciona un canal o agrega un enlace para mostrar la página.");
  return buttons;
}
