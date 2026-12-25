"use client";

import { useEffect, useRef } from "react";
import type { Input, Party, Settlement } from "@/lib/engine";
import { formatDate, formatNumber, T, type Lang } from "@/lib/i18n";
import { formatEuro } from "@/lib/money";
import { BUILDING } from "@/lib/sample";

export function Statement({ party, settlement, input, lang, onClose }: { party: Party; settlement: Settlement; input: Input; lang: Lang; onClose: () => void }) {
  const t = T[lang];
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.scrollIntoView({ block: "start" });
  }, [party.id]);
  const eur = (c: number) => formatEuro(c, lang);
  const expired = party.balance > 0 && party.payable === 0;

  return (
    <section ref={ref} tabIndex={-1} aria-label={t.statement} className="sheet mx-auto max-w-3xl border border-line bg-white p-6 shadow-sm outline-none sm:p-10">
      <div className="no-print mb-8 flex flex-wrap gap-3">
        <button type="button" onClick={() => window.print()} className="cursor-pointer rounded bg-blue px-4 py-2 font-medium text-white hover:bg-[#0f4a77]">{t.print}</button>
        <button type="button" onClick={onClose} className="cursor-pointer rounded border border-line px-4 py-2 hover:bg-page">{t.close}</button>
      </div>
      <p className="text-sm text-soft">{BUILDING.name}, {BUILDING.address}</p>
      <h2 className="mt-1 text-2xl font-semibold">{t.statement}</h2>
      <dl className="mt-5 grid gap-x-8 gap-y-1 text-[15px] sm:grid-cols-[auto_1fr]">
        <dt className="text-soft">{t.name}</dt><dd>{party.tenancy?.name}, {party.unit.label}, {formatNumber(party.unit.area, lang)} m²</dd>
        <dt className="text-soft">{t.period}</dt><dd>{formatDate(input.period.start, lang)} – {formatDate(input.period.end, lang)}</dd>
        <dt className="text-soft">{t.stay}</dt><dd>{formatDate(party.range.start, lang)} – {formatDate(party.range.end, lang)} ({party.days} {t.days})</dd>
      </dl>
      <div className="mt-6 relative overflow-x-auto">
        <table className="w-full min-w-[520px] text-[15px]">
          <thead>
            <tr className="border-b-2 border-ink text-left text-sm">
              <th className="py-2 font-medium">{t.costType}</th>
              <th className="py-2 font-medium">{t.key}</th>
              <th className="py-2 text-right font-medium">{t.total}</th>
              <th className="py-2 text-right font-medium">{t.yourPart}</th>
              <th className="py-2 text-right font-medium">{t.yourShare}</th>
            </tr>
          </thead>
          <tbody>
            {party.lines.map((l) => (
              <tr key={l.id} className="border-b border-line">
                <td className="py-1.5">{t.kinds[l.kind]}</td>
                <td className="py-1.5 text-soft">{t.keys[l.key]}</td>
                <td className="py-1.5 text-right">{eur(l.total)}</td>
                <td className="py-1.5 text-right">{formatNumber((l.weight / l.weightTotal) * 100, lang, 2)} %</td>
                <td className="py-1.5 text-right">{eur(l.share)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan={4} className="pt-3">{t.sum}</td><td className="pt-3 text-right">{eur(party.total)}</td></tr>
            <tr><td colSpan={4} className="py-1">{t.minusPaid}</td><td className="py-1 text-right">{eur(-party.prepaid)}</td></tr>
            <tr className="border-t-2 border-ink text-lg font-semibold">
              <td colSpan={4} className="pt-2">{party.balance > 0 ? t.demand : party.balance < 0 ? t.refund : t.even}</td>
              <td className={`pt-2 text-right ${party.balance > 0 ? "text-owe" : "text-credit"}`}>{eur(Math.abs(party.payable))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="mt-6 space-y-2 text-sm text-soft">
        {expired && <p className="font-medium text-owe">{t.expired}</p>}
        {input.heating.co2Cost > 0 && <p>{t.co2Note(settlement.co2.landlordPercent, settlement.co2.index + 1)}</p>}
        {party.range.end === input.period.end && <p>{t.suggestion(eur(party.suggestedMonthly))}</p>}
        <p>{t.objection}</p>
      </div>
    </section>
  );
}
