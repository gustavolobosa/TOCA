export const plans = {
  mensual: { name: "Plan mensual", net: 2200, vat: 418, total: 2618, months: 1, period: "mes" },
  anual: { name: "Plan anual", net: 22000, vat: 4180, total: 26180, months: 12, period: "año" },
} as const;
export type PlanId = keyof typeof plans;
export const maxNfcQuantity = 100;
export function isNfcQuantity(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= maxNfcQuantity;
}
export function isPlan(value: unknown): value is PlanId { return value === "mensual" || value === "anual"; }
export function pesos(value: number) { return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(value); }

export const maxMonthlyUnitNet = 1000000;
export function assignedMonthlyPrice(quantity: number, unitNet: number) {
  if (!isNfcQuantity(quantity) || !Number.isInteger(unitNet) || unitNet < 1 || unitNet > maxMonthlyUnitNet) return null;
  const net = quantity * unitNet;
  const vat = Math.round(net * 19 / 100);
  return { net, vat, total: net + vat };
}
