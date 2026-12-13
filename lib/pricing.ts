function priceWithVat(net: number) {
  const vat = Math.round(net * 19 / 100);
  return { net, vat, total: net + vat };
}

function planPrice(monthlyNet: number, months: 1 | 12) {
  return { monthlyNet, months, ...priceWithVat(monthlyNet * months) };
}

export const plans = {
  mensual: { name: "Plan mensual", ...planPrice(2300, 1), period: "mes" },
  anual: { name: "Plan anual", ...planPrice(1900, 12), period: "año" },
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
  return priceWithVat(quantity * unitNet);
}
