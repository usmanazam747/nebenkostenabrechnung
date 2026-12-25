"use client";

import { useEffect, useMemo, useState } from "react";
import { CO2_STEPS } from "@/lib/co2";
import { CATEGORIES, settle, validate, type AllocationKey, type Category, type Cost, type Heating, type Input, type Tenancy } from "@/lib/engine";
import { ALLOCATION_KEYS, formatDate, formatNumber, T, type Lang } from "@/lib/i18n";
import { formatEuro } from "@/lib/money";
import { isDate } from "@/lib/period";
import { BUILDING, SAMPLE } from "@/lib/sample";
import { cents, euros, NumberField, SelectField, TextField } from "./Fields";
import { Statement } from "./Statement";
import { Timeline } from "./Timeline";

const card = "min-w-0 rounded-lg border border-line bg-white p-5 sm:p-6";

export function Calculator() {
  const [lang, setLang] = useState<Lang>("de");
  const [input, setInput] = useState<Input>(SAMPLE);
  const [version, setVersion] = useState(0); // remounts the number fields on reset
  const [tenantId, setTenantId] = useState<string | null>("t3");
  const [openId, setOpenId] = useState<string | null>(null);
  const t = T[lang];
  const eur = (c: number) => formatEuro(c, lang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const { errors, outcome } = useMemo(() => {
    const errors = validate(input).filter((i) => i.level === "error");
    return { errors, outcome: errors.length ? null : settle(input) };
  }, [input]);
  const s = outcome?.settlement;
  const landlordTotal = s ? s.landlord.vacancy + s.landlord.co2 + s.landlord.notAllocable + s.landlord.lateLoss : 0;
  const open = s?.parties.find((p) => p.id === openId && p.tenancy);
  const tenant = input.tenancies.find((x) => x.id === tenantId);
  const datesOk = isDate(input.period.start) && isDate(input.period.end) && input.period.start <= input.period.end
    && input.tenancies.every((x) => isDate(x.start) && (x.end === null || isDate(x.end)));

  const patch = (p: Partial<Input>) => setInput((i) => ({ ...i, ...p }));
  const patchTenant = (p: Partial<Tenancy>) => setInput((i) => ({ ...i, tenancies: i.tenancies.map((x) => (x.id === tenantId ? { ...x, ...p } : x)) }));
  const patchCost = (id: string, p: Partial<Cost>) => setInput((i) => ({ ...i, costs: i.costs.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const patchHeating = (p: Partial<Heating>) => setInput((i) => ({ ...i, heating: { ...i.heating, ...p } }));

  return (
    <>
      <div className="no-print">
        <header className="border-b border-line bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-4 px-4 py-6 sm:px-6">
            <div>
              <h1 className="text-2xl font-semibold sm:text-3xl">{t.title}</h1>
              <p className="mt-1.5 max-w-2xl text-soft">{t.intro}</p>
              <p className="mt-1.5 text-sm text-soft">{t.demo}</p>
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => { setInput(SAMPLE); setVersion((v) => v + 1); setOpenId(null); setTenantId("t3"); }} className="cursor-pointer rounded border border-line px-3 py-1.5 text-sm hover:bg-page">{t.reset}</button>
              <button type="button" onClick={() => setLang(lang === "de" ? "en" : "de")} className="cursor-pointer rounded border border-line px-3 py-1.5 text-sm hover:bg-page">{lang === "de" ? "English" : "Deutsch"}</button>
            </div>
          </div>
        </header>

        <main key={version} className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
          <section className={card} aria-labelledby="occ">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id="occ" className="text-xl font-semibold">{t.occupancy}</h2>
                <p className="text-sm text-soft">{BUILDING.name}, {BUILDING.address}</p>
              </div>
              <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
                <TextField type="date" label={`${t.period} ${t.from}`} value={input.period.start} onChange={(v) => patch({ period: { ...input.period, start: v } })} />
                <TextField type="date" label={t.to} value={input.period.end} onChange={(v) => patch({ period: { ...input.period, end: v } })} />
                <TextField type="date" label={t.delivered} value={input.deliveredOn} onChange={(v) => patch({ deliveredOn: v })} />
              </div>
            </div>
            <p className="mb-3 mt-4 text-sm text-soft">{t.occupancyHint}</p>
            {datesOk && <Timeline input={input} lang={lang} selected={tenantId} onSelect={setTenantId} />}
            {tenant && (
              <div key={tenant.id} className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-5 sm:grid-cols-4 lg:grid-cols-7">
                <TextField label={t.name} value={tenant.name} onChange={(v) => patchTenant({ name: v })} />
                <TextField type="date" label={t.moveIn} value={tenant.start} onChange={(v) => patchTenant({ start: v })} />
                <TextField type="date" label={t.moveOut} value={tenant.end ?? ""} hint={t.openEnd} onChange={(v) => patchTenant({ end: v || null })} />
                <NumberField label={t.persons} value={tenant.persons} onChange={(v) => patchTenant({ persons: v })} />
                <NumberField money label={t.prepaid} value={euros(tenant.prepaid)} onChange={(v) => patchTenant({ prepaid: cents(v) })} />
                <NumberField label={t.waterM3} value={tenant.waterM3} onChange={(v) => patchTenant({ waterM3: v })} />
                <NumberField label={t.heatUnits} value={tenant.heatUnits} onChange={(v) => patchTenant({ heatUnits: v })} />
              </div>
            )}
          </section>

          <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
            <section className={card} aria-labelledby="costs">
              <h2 id="costs" className="mb-3 text-xl font-semibold">{t.costs}</h2>
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[540px] text-[15px]">
                  <thead>
                    <tr className="text-left text-sm text-soft">
                      <th className="pb-1 font-normal">{t.costType}</th>
                      <th className="w-32 pb-1 text-right font-normal">{t.amount}</th>
                      <th className="w-44 pb-1 pl-3 font-normal">{t.key}</th>
                      <th className="w-8"><span className="sr-only">{t.remove}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {input.costs.map((c) => (
                      <tr key={c.id}>
                        <td className="py-1 pr-3">
                          <SelectField label={t.costType} value={c.category} onChange={(v) => patchCost(c.id, { category: v as Category, key: CATEGORIES[v as Category].key })} options={Object.keys(CATEGORIES).map((k) => ({ value: k, label: t.kinds[k as Category] }))} />
                        </td>
                        <td className="py-1"><NumberField money hideLabel label={`${t.amount} ${t.kinds[c.category]}`} value={euros(c.amount)} onChange={(v) => patchCost(c.id, { amount: cents(v) })} /></td>
                        <td className="py-1 pl-3">
                          {CATEGORIES[c.category].allocable
                            ? <SelectField label={t.key} value={c.key} onChange={(v) => patchCost(c.id, { key: v as AllocationKey })} options={ALLOCATION_KEYS.map((k) => ({ value: k, label: t.keys[k] }))} />
                            : <span className="text-sm text-owe">{t.notPassed}</span>}
                        </td>
                        <td className="text-right">
                          <button type="button" aria-label={`${t.remove}: ${t.kinds[c.category]}`} onClick={() => patch({ costs: input.costs.filter((x) => x.id !== c.id) })} className="cursor-pointer rounded px-2 py-1 text-soft hover:bg-page hover:text-owe">×</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button type="button" onClick={() => patch({ costs: [...input.costs, { id: crypto.randomUUID(), category: "other", amount: 0, key: "area" }] })} className="mt-3 cursor-pointer rounded border border-line px-3 py-1.5 text-sm hover:bg-page">{t.addCost}</button>
            </section>

            <section className={card} aria-labelledby="heat">
              <h2 id="heat" className="mb-3 text-xl font-semibold">{t.heating}</h2>
              <div className="grid grid-cols-2 items-end gap-3">
                <NumberField money label={t.heatTotal} value={euros(input.heating.total)} onChange={(v) => patchHeating({ total: cents(v) })} />
                <NumberField money label={t.co2Cost} value={euros(input.heating.co2Cost)} onChange={(v) => patchHeating({ co2Cost: cents(v) })} />
                <NumberField label={t.co2Kg} value={input.heating.co2Kg} onChange={(v) => patchHeating({ co2Kg: v })} />
                <NumberField label={t.usePercent} value={input.heating.consumptionPercent} onChange={(v) => patchHeating({ consumptionPercent: v })} />
              </div>
              <label className="mt-3 flex gap-2.5 text-sm">
                <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-blue" checked={input.heating.requires70} onChange={(e) => patchHeating({ requires70: e.target.checked })} />
                {t.requires70}
              </label>
              {s && (
                <div className="mt-5 border-t border-line pt-4">
                  <h3 className="mb-2 text-sm font-medium">{t.co2Ladder}</h3>
                  <ol className="flex h-14 items-end gap-1" aria-hidden>
                    {CO2_STEPS.map((step, i) => (
                      <li key={step.landlord} className={`flex-1 rounded-t ${i === s.co2.index ? "bg-owe" : "bg-[#d8e0e4]"}`} style={{ height: `${20 + i * 8.8}%` }} />
                    ))}
                  </ol>
                  <p className="mt-2 text-sm">{t.co2Text(formatNumber(s.co2.perM2, lang), s.co2.landlordPercent, eur(s.co2.landlordShare))}</p>
                </div>
              )}
            </section>
          </div>

          <section className={card} aria-labelledby="res" aria-live="polite">
            <h2 id="res" className="text-xl font-semibold">{t.result}</h2>
            {!s && (
              <div className="mt-3 rounded border border-owe bg-[#fdf1ee] p-4">
                <p className="font-medium text-owe">{t.fix}</p>
                <ul className="mt-1 list-disc pl-5">
                  {errors.map((e, i) => <li key={i}>{t.issues[e.code]}{e.ref ? `: ${e.ref}` : ""}</li>)}
                </ul>
              </div>
            )}
            {s && (
              <>
                <p className={`mt-1 ${s.late ? "font-medium text-owe" : "text-soft"}`}>{s.late ? t.lateText(formatDate(s.deadline, lang)) : t.deadline(formatDate(s.deadline, lang))}</p>
                {outcome.issues.filter((i) => i.code === "noConsumption").map((i) => <p key={i.ref} className="mt-1 text-owe">{t.issues.noConsumption}</p>)}
                <div className="mt-4 relative overflow-x-auto">
                  <table className="w-full min-w-[760px] [&_td]:pr-4 [&_th]:pr-4">
                    <thead>
                      <tr className="border-b-2 border-ink text-left text-sm">
                        <th className="py-2 font-medium">{t.unit}</th><th className="py-2 font-medium">{t.name}</th>
                        <th className="py-2 text-right font-medium">{t.days}</th><th className="py-2 text-right font-medium">{t.share}</th>
                        <th className="py-2 text-right font-medium">{t.paid}</th><th className="py-2 text-right font-medium">{t.owes} / {t.gets}</th><th />
                      </tr>
                    </thead>
                    <tbody>
                      {s.parties.map((p) => (
                        <tr key={p.id} className="border-b border-line">
                          <td className="py-2">{p.unit.label}</td>
                          <td className={p.tenancy ? "py-2" : "py-2 text-soft"}>{p.tenancy?.name ?? `${t.vacant} (${t.landlord})`}</td>
                          <td className="py-2 text-right">{p.days}</td>
                          <td className="py-2 text-right">{eur(p.total)}</td>
                          <td className="py-2 text-right">{p.tenancy ? eur(p.prepaid) : ""}</td>
                          <td className={`py-2 text-right font-medium ${p.payable > 0 ? "text-owe" : "text-credit"}`}>
                            {p.tenancy && (p.payable === 0 ? eur(0) : `${p.payable > 0 ? t.owes : t.gets} ${eur(Math.abs(p.payable))}`)}
                          </td>
                          <td className="py-2 pl-4 text-right">
                            {p.tenancy && <button type="button" onClick={() => setOpenId(p.id)} aria-label={`${t.open}: ${p.tenancy.name}`} className="cursor-pointer text-blue underline underline-offset-2">{t.open}</button>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <h3 className="mt-6 font-medium">{t.landlordPays}</h3>
                <dl className="mt-1 grid max-w-md grid-cols-[1fr_auto] gap-x-6 gap-y-1">
                  <dt>{t.vacancyCost}</dt><dd className="text-right">{eur(s.landlord.vacancy)}</dd>
                  <dt>{t.co2Share}</dt><dd className="text-right">{eur(s.landlord.co2)}</dd>
                  <dt>{t.notAllocableCost}</dt><dd className="text-right">{eur(s.landlord.notAllocable)}</dd>
                  {s.late && <><dt>{t.lateLoss}</dt><dd className="text-right">{eur(s.landlord.lateLoss)}</dd></>}
                  <dt className="border-t border-line pt-1 font-medium">{t.sum}</dt><dd className="border-t border-line pt-1 text-right font-medium">{eur(landlordTotal)}</dd>
                </dl>
                <p className="mt-3 text-sm text-soft">{t.sumCheck(eur(s.totalCosts - landlordTotal), eur(landlordTotal), eur(s.totalCosts))}</p>
              </>
            )}
          </section>
        </main>
      </div>
      {open && s && <div className="px-4 pb-12 sm:px-6 print:p-0"><Statement party={open} settlement={s} input={input} lang={lang} onClose={() => setOpenId(null)} /></div>}
    </>
  );
}
