import { co2Step } from "./co2.ts";
import { distribute, type Cents } from "./money.ts";
import { addMonths, days, degreeDays, gaps, intersect, isDate, type ISODate, type Range } from "./period.ts";

export type AllocationKey = "area" | "persons" | "units" | "water";

/** `allocable: false` marks costs a landlord may never pass on to tenants. */
export const CATEGORIES = {
  propertyTax: { allocable: true, key: "area" },
  water: { allocable: true, key: "water" },
  waste: { allocable: true, key: "persons" },
  cleaning: { allocable: true, key: "area" },
  garden: { allocable: true, key: "area" },
  electricity: { allocable: true, key: "area" },
  insurance: { allocable: true, key: "area" },
  caretaker: { allocable: true, key: "area" },
  elevator: { allocable: true, key: "units" },
  other: { allocable: true, key: "area" },
  administration: { allocable: false, key: "area" },
  repairs: { allocable: false, key: "area" },
} as const satisfies Record<string, { allocable: boolean; key: AllocationKey }>;
export type Category = keyof typeof CATEGORIES;

export type Unit = { id: string; label: string; area: number };
export type Tenancy = {
  id: string;
  unitId: string;
  name: string;
  start: ISODate;
  end: ISODate | null;
  persons: number;
  /** Prepayments the tenant actually paid for this period. */
  prepaid: Cents;
  waterM3: number;
  heatUnits: number;
};
export type Cost = { id: string; category: Category; amount: Cents; key: AllocationKey };
export type Heating = {
  /** Full bill, CO2 costs included. */
  total: Cents;
  co2Cost: Cents;
  co2Kg: number;
  /** Percent billed by metered use; the rest goes by floor area. */
  consumptionPercent: number;
  /** Oil or gas, below the 1995 insulation standard, pipes mostly insulated: 70 % is mandatory. */
  requires70: boolean;
};
export type Input = {
  period: Range;
  deliveredOn: ISODate;
  units: Unit[];
  tenancies: Tenancy[];
  costs: Cost[];
  heating: Heating;
};

export type IssueCode =
  | "badDate"
  | "periodTooLong"
  | "noUnits"
  | "badArea"
  | "badNumber"
  | "endBeforeStart"
  | "overlap"
  | "consumptionRange"
  | "requires70"
  | "co2AboveTotal"
  | "noConsumption"
  | "notAllocable"
  | "late";
export type Issue = { level: "error" | "warning"; code: IssueCode; ref?: string };

export type Line = {
  id: string;
  kind: Category | "heatingUse" | "heatingBase";
  key: AllocationKey | "heat" | "degreeDays";
  total: Cents;
  weight: number;
  weightTotal: number;
  share: Cents;
};
export type Party = {
  id: string;
  unit: Unit;
  /** null: the flat was empty and the landlord carries the costs. */
  tenancy: Tenancy | null;
  range: Range;
  days: number;
  lines: Line[];
  total: Cents;
  prepaid: Cents;
  /** Positive: the tenant owes money. Negative: the tenant gets money back. */
  balance: Cents;
  /** What can still be claimed or must be repaid, after the deadline check. */
  payable: Cents;
  suggestedMonthly: Cents;
};
export type Settlement = {
  parties: Party[];
  co2: ReturnType<typeof co2Step> & { landlordShare: Cents };
  deadline: ISODate;
  late: boolean;
  landlord: { vacancy: Cents; co2: Cents; notAllocable: Cents; lateLoss: Cents };
  totalCosts: Cents;
};

export function validate(input: Input): Issue[] {
  const issues: Issue[] = [];
  const err = (code: IssueCode, ref?: string) => issues.push({ level: "error", code, ref });
  const { period, units, tenancies, costs, heating } = input;

  if (![period.start, period.end, input.deliveredOn].every(isDate)) {
    err("badDate");
    return issues;
  }
  if (period.end < period.start) err("endBeforeStart");
  else if (period.end >= addMonths(period.start, 12)) err("periodTooLong");
  if (units.length === 0) err("noUnits");
  for (const u of units) if (!(u.area > 0)) err("badArea", u.label);

  for (const t of tenancies) {
    if (!isDate(t.start) || (t.end !== null && !isDate(t.end))) err("badDate", t.name);
    else if (t.end !== null && t.end < t.start) err("endBeforeStart", t.name);
    if (![t.persons, t.prepaid, t.waterM3, t.heatUnits].every((n) => Number.isFinite(n) && n >= 0)) err("badNumber", t.name);
  }
  for (const u of units) {
    const own = tenancies.filter((t) => t.unitId === u.id).sort((a, b) => a.start.localeCompare(b.start));
    for (let i = 1; i < own.length; i++) {
      const prev = own[i - 1];
      if (prev.end === null || prev.end >= own[i].start) err("overlap", u.label);
    }
  }

  const amounts = [...costs.map((c) => c.amount), heating.total, heating.co2Cost, heating.co2Kg];
  if (!amounts.every((n) => Number.isFinite(n) && n >= 0)) err("badNumber");
  if (!(heating.consumptionPercent >= 50 && heating.consumptionPercent <= 70)) err("consumptionRange");
  else if (heating.requires70 && heating.consumptionPercent !== 70) err("requires70");
  if (heating.co2Cost > heating.total) err("co2AboveTotal");

  for (const c of costs) if (!CATEGORIES[c.category].allocable) issues.push({ level: "warning", code: "notAllocable", ref: c.id });
  return issues;
}

/** Calculates the whole building. Call `validate` first; errors make this throw. */
export function settle(input: Input): { settlement: Settlement; issues: Issue[] } {
  const issues = validate(input);
  const fatal = issues.find((i) => i.level === "error");
  if (fatal) throw new Error(`invalid input: ${fatal.code}`);

  const { period, units, tenancies, costs, heating } = input;
  const parties: Party[] = units.flatMap((unit) => {
    const lived = tenancies
      .filter((t) => t.unitId === unit.id)
      .flatMap((t) => {
        const range = intersect(period, { start: t.start, end: t.end ?? period.end });
        return range ? [{ tenancy: t as Tenancy | null, range }] : [];
      });
    const empty = gaps(period, lived.map((l) => l.range)).map((range) => ({ tenancy: null as Tenancy | null, range }));
    return [...lived, ...empty]
      .sort((a, b) => a.range.start.localeCompare(b.range.start))
      .map(({ tenancy, range }) => ({
        id: tenancy?.id ?? `${unit.id}:${range.start}`,
        unit,
        tenancy,
        range,
        days: days(range),
        lines: [],
        total: 0,
        prepaid: tenancy?.prepaid ?? 0,
        balance: 0,
        payable: 0,
        suggestedMonthly: 0,
      }));
  });

  const weightOf: Record<Line["key"], (p: Party) => number> = {
    area: (p) => p.unit.area * p.days,
    // An empty flat counts as one person, so neighbours never pay for vacancy.
    persons: (p) => (p.tenancy ? p.tenancy.persons : 1) * p.days,
    units: (p) => p.days,
    water: (p) => p.tenancy?.waterM3 ?? 0,
    heat: (p) => p.tenancy?.heatUnits ?? 0,
    degreeDays: (p) => p.unit.area * degreeDays(p.range),
  };
  const allocate = (id: string, kind: Line["kind"], total: Cents, wanted: Line["key"], fallback: Line["key"]) => {
    if (total === 0) return;
    let key = wanted;
    let weights = parties.map(weightOf[key]);
    if (weights.every((w) => w === 0)) {
      issues.push({ level: "warning", code: "noConsumption", ref: id });
      key = fallback;
      weights = parties.map(weightOf[key]);
    }
    const weightTotal = weights.reduce((a, b) => a + b, 0);
    distribute(total, weights).forEach((share, i) => {
      parties[i].lines.push({ id, kind, key, total, weight: weights[i], weightTotal, share });
      parties[i].total += share;
    });
  };

  let notAllocable = 0;
  for (const c of costs) {
    if (CATEGORIES[c.category].allocable) allocate(c.id, c.category, c.amount, c.key, "area");
    else notAllocable += c.amount;
  }

  const area = units.reduce((a, u) => a + u.area, 0);
  const fullYear = days({ start: period.start, end: addMonths(period.start, 12) }) - 1;
  const step = co2Step(heating.co2Kg, area, days(period) / fullYear);
  const [co2Landlord] = distribute(heating.co2Cost, [step.landlordPercent, 100 - step.landlordPercent]);
  const [byUse, byArea] = distribute(heating.total - co2Landlord, [heating.consumptionPercent, 100 - heating.consumptionPercent]);
  allocate("heatingUse", "heatingUse", byUse, "heat", "degreeDays");
  allocate("heatingBase", "heatingBase", byArea, "degreeDays", "degreeDays");

  const deadline = addMonths(period.end, 12);
  const late = input.deliveredOn > deadline;
  let vacancy = 0;
  let lateLoss = 0;
  for (const p of parties) {
    if (!p.tenancy) {
      vacancy += p.total;
      continue;
    }
    p.balance = p.total - p.prepaid;
    // Too late: the landlord loses back payments but still owes refunds.
    p.payable = late ? Math.min(p.balance, 0) : p.balance;
    lateLoss += p.balance - p.payable;
    p.suggestedMonthly = Math.ceil(((p.total / p.days) * 365) / 12 / 100) * 100;
  }
  if (late) issues.push({ level: "warning", code: "late" });

  return {
    issues,
    settlement: {
      parties,
      co2: { ...step, landlordShare: co2Landlord },
      deadline,
      late,
      landlord: { vacancy, co2: co2Landlord, notAllocable, lateLoss },
      totalCosts: costs.reduce((a, c) => a + c.amount, 0) + heating.total,
    },
  };
}
