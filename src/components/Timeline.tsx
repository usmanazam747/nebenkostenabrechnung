"use client";

import type { Input } from "@/lib/engine";
import { formatDate, T, type Lang } from "@/lib/i18n";
import { days, gaps, intersect } from "@/lib/period";

/** The building over the year: one row per flat, one bar per tenancy. */
export function Timeline({ input, lang, selected, onSelect }: { input: Input; lang: Lang; selected: string | null; onSelect: (id: string) => void }) {
  const t = T[lang];
  const { period, units, tenancies } = input;
  const whole = days(period);
  const pos = (r: { start: string; end: string }) => ({
    left: `${((days({ start: period.start, end: r.start }) - 1) / whole) * 100}%`,
    width: `${(days(r) / whole) * 100}%`,
  });
  const [y, m] = period.start.split("-").map(Number);
  const months = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(y, m - 1 + i, 1)).toISOString().slice(0, 10)).filter((d) => d >= period.start && d <= period.end);

  return (
    <div className="relative overflow-x-auto">
      <div className="min-w-[640px]">
        <div className="relative ml-28 h-6 text-xs text-soft" aria-hidden>
          {months.map((d) => (
            <span key={d} className="absolute border-l border-line pl-1" style={{ left: pos({ start: d, end: d }).left }}>
              {new Intl.DateTimeFormat(lang, { month: "short", timeZone: "UTC" }).format(new Date(d))}
            </span>
          ))}
        </div>
        {units.map((u) => {
          const lived = tenancies.filter((x) => x.unitId === u.id).flatMap((x) => {
            const r = intersect(period, { start: x.start, end: x.end ?? period.end });
            return r ? [{ x, r }] : [];
          });
          return (
            <div key={u.id} className="flex items-center border-t border-line py-1.5">
              <div className="w-28 shrink-0 text-sm">
                <div className="font-medium">{u.label}</div>
                <div className="text-xs text-soft">{String(u.area).replace(".", lang === "de" ? "," : ".")} m²</div>
              </div>
              <div className="relative h-10 grow">
                {gaps(period, lived.map((l) => l.r)).map((r) => (
                  <div key={r.start} className="vacant absolute inset-y-0 flex items-center justify-center overflow-hidden rounded border border-line text-xs" style={pos(r)} title={`${t.vacant}: ${formatDate(r.start, lang)} – ${formatDate(r.end, lang)}`}>
                    <span className="bg-white px-1.5 text-soft">{t.vacant}</span>
                  </div>
                ))}
                {lived.map(({ x, r }) => (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => onSelect(x.id)}
                    aria-pressed={selected === x.id}
                    style={pos(r)}
                    className="absolute inset-y-0 cursor-pointer truncate rounded border-2 border-page bg-[#cfe0ec] px-2.5 text-left text-sm hover:bg-[#bbd3e4] aria-pressed:bg-blue aria-pressed:text-white"
                  >
                    {x.name}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
