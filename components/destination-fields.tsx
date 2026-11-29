"use client";

import { useState } from "react";
import { destinationInput, destinationLabel, destinationOptions, parseDestination } from "@/lib/destinations";
import { channelOrder, iconLabels, readButtons } from "@/lib/nfc-options";
import type { DestinationType, DirectDestination, OptionButton, OptionIcon } from "@/lib/types";
import { OptionGrid, OptionSymbol } from "./option-grid";

function DestinationInput({ kind, name, value = "" }: { kind: DirectDestination; name: string; value?: string }) {
  const option = destinationOptions.find(item => item.value === kind)!;
  return <label>{option.field}
    <input name={name} required maxLength={kind === "google_review" ? 256 : 2048}
      type={kind === "generic" ? "url" : kind === "whatsapp" ? "tel" : "text"}
      defaultValue={destinationInput(kind, value)} placeholder={option.placeholder} autoComplete="off" />
  </label>;
}

export function DestinationFields({ type = "instagram", url = "", buttons = [] }: { type?: DestinationType; url?: string; buttons?: OptionButton[] }) {
  const [selected, setSelected] = useState(type);
  const [channels, setChannels] = useState(() => buttons.map(b => b.type).filter(t => t !== "generic"));
  const [links, setLinks] = useState(() => buttons.filter(b => b.type === "generic"));
  const [preview, setPreview] = useState<OptionButton[] | string | null>(null);
  const [error, setError] = useState("");

  function showPreview(form: HTMLFormElement) {
    const data = new FormData(form);
    try {
      const origin = window.location.origin;
      setPreview(selected === "options" ? readButtons(data, origin) : parseDestination(selected, data.get("destination"), origin).destination_url);
      setError("");
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : "Revisa el destino.");
    }
  }

  return <div className="destination-fields" onChange={() => { setError(""); setPreview(null); }}>
    <label>Tipo de destino
      <select name="destination_type" value={selected} onChange={e => setSelected(e.target.value as DestinationType)}>
        {destinationOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        <option value="options">Página de opciones</option>
      </select>
    </label>
    {selected !== "options" && <DestinationInput key={selected} kind={selected} name="destination" value={selected === type ? url : ""}/>}
    <fieldset disabled={selected !== "options"} hidden={selected !== "options"}>
      <legend>Opciones que verá el visitante</legend>
      {channelOrder.map(kind => {
        const enabled = channels.includes(kind);
        return <div className="option-channel" key={kind}>
          <label className="checkbox-label"><input type="checkbox" name={`enable_${kind}`} checked={enabled}
            onChange={() => setChannels(enabled ? channels.filter(c => c !== kind) : [...channels, kind])}/>
            <span className="option-label"><OptionSymbol name={kind}/>{destinationLabel(kind)}</span>
          </label>
          <fieldset disabled={!enabled} hidden={!enabled}><DestinationInput kind={kind} name={kind} value={buttons.find(b => b.type === kind)?.url}/></fieldset>
        </div>;
      })}
      <strong>Enlaces personalizados</strong>
      {links.map(link => <fieldset key={link.id} className="option-editor">
        <input type="hidden" name="button_id" value={link.id}/>
        <label>Título<input name={`title_${link.id}`} required maxLength={100} defaultValue={link.title} placeholder="Ej. Ver catálogo"/></label>
        <label>Descripción (opcional)<input name={`description_${link.id}`} maxLength={240} defaultValue={link.description} placeholder="Ej. Explora los productos disponibles"/></label>
        <DestinationInput kind="generic" name={`url_${link.id}`} value={link.url}/>
        <fieldset><legend>Ícono</legend><div className="option-icons">
          {(Object.entries(iconLabels) as [OptionIcon, string][]).map(([icon, label]) => <label key={icon}>
            <input type="radio" name={`icon_${link.id}`} value={icon} defaultChecked={link.icon === icon}/><OptionSymbol name={icon}/>{label}
          </label>)}
        </div></fieldset>
        <button type="button" className="text-button" onClick={() => { setLinks(links.filter(b => b.id !== link.id)); setPreview(null); }}>Quitar enlace</button>
      </fieldset>)}
      <button className="button button-secondary" type="button" onClick={() => {
        setLinks([...links, { id: crypto.randomUUID(), type: "generic", title: "", description: "", url: "", icon: "link" }]);
        setError(""); setPreview(null);
      }}>Agregar enlace</button>
    </fieldset>
    <button type="button" className="text-button" onClick={e => showPreview(e.currentTarget.form!)}>Probar toque NFC</button>
    {error && <p className="form-error" role="alert">{error}</p>}
    {preview && <section className="options-preview" aria-label="Vista previa">
      {typeof preview === "string" ? <a href={preview} target="_blank" rel="noopener noreferrer">{preview}</a> : <OptionGrid buttons={preview}/>}
      <button type="button" className="text-button" onClick={() => setPreview(null)}>Cerrar vista previa</button>
    </section>}
  </div>;
}
