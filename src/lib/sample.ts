import type { Input } from "./engine.ts";

/** Invented building, invented people, invented amounts. */
export const BUILDING = { name: "Musterhaus am Deich", address: "Beispielweg 12, 28000 Bremen" };

export const SAMPLE: Input = {
  period: { start: "2025-01-01", end: "2025-12-31" },
  deliveredOn: "2026-03-16",
  units: [
    { id: "u1", label: "EG links", area: 58.5 },
    { id: "u2", label: "EG rechts", area: 72 },
    { id: "u3", label: "1. OG links", area: 58.5 },
    { id: "u4", label: "1. OG rechts", area: 72 },
    { id: "u5", label: "DG", area: 94 },
  ],
  tenancies: [
    { id: "t1", unitId: "u1", name: "A. Petersen", start: "2019-04-01", end: null, persons: 1, prepaid: 216000, waterM3: 38, heatUnits: 1420 },
    { id: "t2", unitId: "u2", name: "Familie Yildiz", start: "2021-09-01", end: null, persons: 4, prepaid: 276000, waterM3: 142, heatUnits: 2380 },
    { id: "t3", unitId: "u3", name: "J. Brandt", start: "2017-02-01", end: "2025-04-30", persons: 2, prepaid: 64000, waterM3: 27, heatUnits: 1110 },
    { id: "t4", unitId: "u3", name: "S. Kowalski", start: "2025-07-01", end: null, persons: 1, prepaid: 108000, waterM3: 21, heatUnits: 730 },
    { id: "t5", unitId: "u4", name: "M. und L. Hansen", start: "2014-11-01", end: null, persons: 2, prepaid: 288000, waterM3: 79, heatUnits: 1650 },
    { id: "t6", unitId: "u5", name: "R. Okafor", start: "2023-06-15", end: null, persons: 3, prepaid: 300000, waterM3: 104, heatUnits: 3240 },
  ],
  costs: [
    { id: "c1", category: "propertyTax", amount: 184260, key: "area" },
    { id: "c2", category: "water", amount: 196840, key: "water" },
    { id: "c3", category: "waste", amount: 89400, key: "persons" },
    { id: "c4", category: "cleaning", amount: 134400, key: "area" },
    { id: "c5", category: "electricity", amount: 31872, key: "area" },
    { id: "c6", category: "insurance", amount: 162735, key: "area" },
    { id: "c7", category: "garden", amount: 72000, key: "area" },
    { id: "c8", category: "administration", amount: 168000, key: "area" },
    { id: "c9", category: "repairs", amount: 94318, key: "area" },
  ],
  heating: { total: 598000, co2Cost: 59080, co2Kg: 9027, consumptionPercent: 70, requires70: true },
};
