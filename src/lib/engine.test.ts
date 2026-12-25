import assert from "node:assert/strict";
import { test } from "node:test";
import { co2Step } from "./co2.ts";
import { settle, validate, type Input } from "./engine.ts";
import { distribute, parseDecimal } from "./money.ts";
import { addMonths, days, degreeDays, gaps } from "./period.ts";
import { SAMPLE } from "./sample.ts";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const clone = (): Input => structuredClone(SAMPLE);

/** Two equal flats, one cost, no heating: easy to check by hand. */
const tiny = (over: Partial<Input> = {}): Input => ({
  period: { start: "2025-01-01", end: "2025-12-31" },
  deliveredOn: "2026-06-01",
  units: [
    { id: "a", label: "A", area: 50 },
    { id: "b", label: "B", area: 50 },
  ],
  tenancies: [
    { id: "ta", unitId: "a", name: "A", start: "2020-01-01", end: null, persons: 1, prepaid: 40000, waterM3: 10, heatUnits: 100 },
    { id: "tb", unitId: "b", name: "B", start: "2020-01-01", end: null, persons: 3, prepaid: 60000, waterM3: 30, heatUnits: 300 },
  ],
  costs: [{ id: "c", category: "waste", amount: 100000, key: "persons" }],
  heating: { total: 0, co2Cost: 0, co2Kg: 0, consumptionPercent: 70, requires70: false },
  ...over,
});
const party = (i: Input, id: string) => settle(i).settlement.parties.find((p) => p.id === id)!;

test("distribute never loses a cent", () => {
  assert.deepEqual(distribute(100, [1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(distribute(-100, [1, 1, 1]), [-34, -33, -33]);
  assert.deepEqual(distribute(5, [0, 1]), [0, 5]);
  for (let n = 0; n < 500; n++) {
    const w = Array.from({ length: 1 + (n % 9) }, (_, i) => ((n * 7919 + i * 104729) % 1000) / 7 + 0.01);
    assert.equal(sum(distribute(n * 997, w)), n * 997);
  }
  assert.throws(() => distribute(100, [0, 0]));
});

test("reads German and plain numbers", () => {
  assert.equal(parseDecimal("1.234,56"), 1234.56);
  assert.equal(parseDecimal("1.234"), 1234);
  assert.equal(parseDecimal("58.5"), 58.5);
  assert.equal(parseDecimal("58,5 €"), 58.5);
  assert.equal(parseDecimal("-5"), null);
  assert.equal(parseDecimal("abc"), null);
});

test("calendar helpers", () => {
  assert.equal(days({ start: "2024-01-01", end: "2024-12-31" }), 366);
  assert.equal(addMonths("2025-12-31", 12), "2026-12-31");
  assert.equal(addMonths("2024-02-29", 12), "2025-02-28");
  assert.equal(addMonths("2025-06-30", 12), "2026-06-30");
  assert.equal(Math.round(degreeDays({ start: "2025-01-01", end: "2025-12-31" })), 1000);
  assert.deepEqual(gaps({ start: "2025-01-01", end: "2025-12-31" }, [{ start: "2025-02-01", end: "2025-11-30" }]), [
    { start: "2025-01-01", end: "2025-01-31" },
    { start: "2025-12-01", end: "2025-12-31" },
  ]);
});

test("CO2 steps match the annex at every boundary", () => {
  const cases: [number, number][] = [
    [11.9, 0], [12, 10], [16.9, 10], [17, 20], [22, 30], [27, 40], [32, 50], [37, 60], [42, 70], [47, 80], [51.9, 80], [52, 95], [90, 95],
  ];
  for (const [perM2, landlord] of cases) assert.equal(co2Step(perM2 * 100, 100).landlordPercent, landlord, `${perM2} kg`);
  assert.equal(co2Step(1196, 100).landlordPercent, 10, "11.96 is rounded to 12.0 first");
  assert.equal(co2Step(600, 100, 0.5).landlordPercent, 10, "limits shrink with a half-year period");
});

test("persons key: 1 of 4 people pays a quarter", () => {
  assert.equal(party(tiny(), "ta").total, 25000);
  assert.equal(party(tiny(), "ta").balance, -15000);
  assert.equal(party(tiny(), "tb").balance, 15000);
});

test("every euro of the building ends up somewhere", () => {
  const { settlement: s } = settle(clone());
  const tenants = sum(s.parties.filter((p) => p.tenancy).map((p) => p.total));
  assert.equal(tenants + s.landlord.vacancy + s.landlord.co2 + s.landlord.notAllocable, s.totalCosts);
  for (const p of s.parties) assert.equal(sum(p.lines.map((l) => l.share)), p.total);
});

test("the landlord pays for vacant days, not the neighbours", () => {
  const full = tiny({ costs: [{ id: "c", category: "insurance", amount: 73000, key: "area" }] });
  const vacant = structuredClone(full);
  vacant.tenancies[1].end = "2025-06-30";
  assert.equal(party(vacant, "ta").total, party(full, "ta").total);
  assert.equal(party(vacant, "tb").total, 18100); // 181 of 365 days
  assert.equal(settle(vacant).settlement.landlord.vacancy, 18400);
});

test("base heating costs follow the winter, not the calendar", () => {
  const i = tiny({ costs: [], heating: { total: 100000, co2Cost: 0, co2Kg: 0, consumptionPercent: 50, requires70: false } });
  i.tenancies[1].end = "2025-03-31";
  const base = party(i, "tb").lines.find((l) => l.kind === "heatingBase")!;
  assert.equal(base.share, 11250); // 45 % of the flat's 250 €, for 90 of 365 days
});

test("the landlord's CO2 share comes off before tenants are billed", () => {
  const i = tiny({ costs: [], heating: { total: 100000, co2Cost: 10000, co2Kg: 3200, consumptionPercent: 70, requires70: false } });
  const { settlement: s } = settle(i);
  assert.equal(s.co2.landlordPercent, 50);
  assert.equal(s.landlord.co2, 5000);
  assert.equal(sum(s.parties.map((p) => p.total)), 95000);
});

test("administration and repairs are never passed on", () => {
  const i = tiny({ costs: [{ id: "x", category: "repairs", amount: 50000, key: "area" }] });
  const { settlement: s, issues } = settle(i);
  assert.equal(sum(s.parties.map((p) => p.total)), 0);
  assert.equal(s.landlord.notAllocable, 50000);
  assert.ok(issues.some((x) => x.code === "notAllocable"));
});

test("after the deadline back payments are lost but refunds stay due", () => {
  const onTime = settle(tiny({ deliveredOn: "2026-12-31" })).settlement;
  assert.equal(onTime.late, false);
  const s = settle(tiny({ deliveredOn: "2027-01-01" })).settlement;
  assert.equal(s.late, true);
  assert.equal(s.parties.find((p) => p.id === "tb")!.payable, 0);
  assert.equal(s.parties.find((p) => p.id === "ta")!.payable, -15000);
  assert.equal(s.landlord.lateLoss, 15000);
});

test("missing meter readings fall back to area and warn", () => {
  const i = tiny({ costs: [{ id: "w", category: "water", amount: 1000, key: "water" }] });
  i.tenancies.forEach((t) => (t.waterM3 = 0));
  const { settlement: s, issues } = settle(i);
  assert.deepEqual(s.parties.map((p) => p.total), [500, 500]);
  assert.ok(issues.some((x) => x.code === "noConsumption"));
});

test("rejects input that cannot be billed", () => {
  const codes = (change: (i: Input) => void) => {
    const i = clone();
    change(i);
    return validate(i).filter((x) => x.level === "error").map((x) => x.code);
  };
  assert.deepEqual(codes(() => {}), []);
  assert.ok(codes((i) => (i.tenancies[2].end = "2025-07-01")).includes("overlap"));
  assert.ok(codes((i) => (i.period.end = "2026-01-01")).includes("periodTooLong"));
  assert.ok(codes((i) => (i.heating.consumptionPercent = 60)).includes("requires70"));
  assert.ok(codes((i) => (i.heating.consumptionPercent = 80)).includes("consumptionRange"));
  assert.ok(codes((i) => (i.units[0].area = 0)).includes("badArea"));
  assert.ok(codes((i) => (i.deliveredOn = "2026-02-30")).includes("badDate"));
  assert.ok(codes((i) => (i.units = [])).includes("noUnits"));
});
