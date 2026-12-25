/** Dates are ISO strings (YYYY-MM-DD) and ranges include both ends. */
export type ISODate = string;
export type Range = { start: ISODate; end: ISODate };

const DAY = 86_400_000;
const toMs = (d: ISODate) => Date.parse(`${d}T00:00:00Z`);
const toISO = (ms: number): ISODate => new Date(ms).toISOString().slice(0, 10);

export const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(toMs(d)) && toISO(toMs(d)) === d;
export const addDays = (d: ISODate, n: number) => toISO(toMs(d) + n * DAY);
export const days = (r: Range) => Math.round((toMs(r.end) - toMs(r.start)) / DAY) + 1;

export function intersect(a: Range, b: Range): Range | null {
  const start = a.start > b.start ? a.start : b.start;
  const end = a.end < b.end ? a.end : b.end;
  return start <= end ? { start, end } : null;
}

/** The parts of `whole` that none of the ranges cover: the vacant days of a flat. */
export function gaps(whole: Range, taken: Range[]): Range[] {
  const out: Range[] = [];
  let cursor = whole.start;
  for (const r of [...taken].sort((a, b) => a.start.localeCompare(b.start))) {
    if (r.start > cursor) out.push({ start: cursor, end: addDays(r.start, -1) });
    if (r.end >= cursor) cursor = addDays(r.end, 1);
  }
  if (cursor <= whole.end) out.push({ start: cursor, end: whole.end });
  return out;
}

/** Same day n months later; the last day of a month stays the last day. */
export function addMonths(d: ISODate, n: number): ISODate {
  const [y, m, day] = d.split("-").map(Number);
  const lastOf = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  const idx = y * 12 + (m - 1) + n;
  const ty = Math.floor(idx / 12);
  const tm = (idx % 12) + 1;
  const last = lastOf(ty, tm);
  return toISO(Date.UTC(ty, tm - 1, day === lastOf(y, m) ? last : Math.min(day, last)));
}

/**
 * Degree-day table (Gradtagszahlen, per mille of a year) used to split base
 * heating costs when tenants change: January counts far more than July.
 */
export const DEGREE_DAYS = [170, 150, 130, 80, 40, 40 / 3, 40 / 3, 40 / 3, 30, 80, 120, 160] as const;

export function degreeDays(r: Range): number {
  let sum = 0;
  for (let ms = toMs(r.start); ms <= toMs(r.end); ms += DAY) {
    const d = new Date(ms);
    const inMonth = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    sum += DEGREE_DAYS[d.getUTCMonth()] / inMonth;
  }
  return sum;
}
