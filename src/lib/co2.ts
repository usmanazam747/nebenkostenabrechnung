/** Annex to the CO2KostAufG: the worse the building, the more the landlord pays. */
export const CO2_STEPS = [
  { below: 12, landlord: 0 },
  { below: 17, landlord: 10 },
  { below: 22, landlord: 20 },
  { below: 27, landlord: 30 },
  { below: 32, landlord: 40 },
  { below: 37, landlord: 50 },
  { below: 42, landlord: 60 },
  { below: 47, landlord: 70 },
  { below: 52, landlord: 80 },
  { below: Infinity, landlord: 95 },
] as const;

/**
 * `yearFraction` is below 1 only when a shorter billing period was agreed; the
 * table limits then shrink with it (section 5 (1) sentence 4).
 */
export function co2Step(kgCo2: number, areaM2: number, yearFraction = 1) {
  const perM2 = Math.round((kgCo2 / areaM2) * 10) / 10;
  const index = CO2_STEPS.findIndex((s) => perM2 < s.below * yearFraction);
  return { perM2, index, landlordPercent: CO2_STEPS[index].landlord };
}
