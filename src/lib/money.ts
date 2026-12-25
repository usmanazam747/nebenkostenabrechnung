/** All amounts are integer cents. Floating point never touches a balance. */
export type Cents = number;

/**
 * Splits an amount by weights so that the parts add up to exactly the total.
 * Leftover cents go to the largest remainders (ties: first in the list).
 */
export function distribute(total: Cents, weights: number[]): Cents[] {
  if (!Number.isInteger(total)) throw new Error("total must be integer cents");
  if (weights.some((w) => !Number.isFinite(w) || w < 0)) throw new Error("weights must be finite and >= 0");
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum === 0) throw new Error("weights must not all be zero");

  const sign = total < 0 ? -1 : 1;
  const abs = Math.abs(total);
  const exact = weights.map((w) => (abs * w) / sum);
  const parts = exact.map(Math.floor);
  let rest = abs - parts.reduce((a, b) => a + b, 0);
  const order = exact
    .map((x, i) => ({ i, r: x - Math.floor(x) }))
    .filter(({ i }) => weights[i] > 0)
    .sort((a, b) => b.r - a.r || a.i - b.i);
  for (let k = 0; rest > 0; k++, rest--) parts[order[k % order.length].i]++;
  return parts.map((p) => (p === 0 ? 0 : p * sign));
}

export function formatEuro(cents: Cents, lang: "de" | "en" = "de"): string {
  return new Intl.NumberFormat(lang === "de" ? "de-DE" : "en-IE", { style: "currency", currency: "EUR" }).format(cents / 100);
}

/**
 * Reads "1.234,56", "1234,56" and "1234.56". A single dot followed by exactly
 * three digits is read the German way, as a thousands separator.
 */
export function parseDecimal(input: string): number | null {
  const s = input.trim().replace(/[€\s]/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return Number(s.replaceAll(".", "").replace(",", "."));
  if (/^\d+([.,]\d+)?$/.test(s)) return Number(s.replace(",", "."));
  return null;
}
