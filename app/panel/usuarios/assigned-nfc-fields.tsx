"use client";

import { useEffect, useRef, useState } from "react";
import { assignedMonthlyPrice, maxMonthlyUnitNet, maxNfcQuantity, pesos } from "@/lib/pricing";

export function AssignedNfcFields({ mode }: { mode: "test" | "production" | null }) {
  const [enabled, setEnabled] = useState(false);
  const [quantity, setQuantity] = useState("1");
  const [unitNet, setUnitNet] = useState("");
  const checkbox = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = checkbox.current?.form;
    function reset() { setEnabled(false); setQuantity("1"); setUnitNet(""); }
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);
  const price = assignedMonthlyPrice(Number(quantity), Number(unitNet));
  return <>
    <label className="checkbox-label"><input ref={checkbox} type="checkbox" name="assignNfc" disabled={!mode}
      checked={enabled} onChange={event => setEnabled(event.target.checked)} />Asignar NFC con suscripción mensual</label>
    {!mode && <small>Los pagos están deshabilitados en este entorno.</small>}
    {enabled && <>
      {mode === "test" && <small>Modo de prueba de Mercado Pago.</small>}
      <label>Cantidad de NFC<input type="number" name="quantity" min={1} max={maxNfcQuantity} required value={quantity} onChange={event => setQuantity(event.target.value)} /></label>
      <label>Precio mensual por NFC, sin IVA (CLP)<input type="number" name="unitNet" min={1} max={maxMonthlyUnitNet} required value={unitNet} onChange={event => setUnitNet(event.target.value)} /></label>
      {price && <div aria-live="polite">Subtotal {pesos(price.net)} · IVA (19 %) {pesos(price.vat)}<br /><strong>Total mensual {pesos(price.total)}</strong></div>}
    </>}
  </>;
}
