"use client";

import { useState } from "react";
import { formatRupiah } from "@/lib/utils";

export function SalesChart({ days }: { days: { date: string; amount: number }[] }) {
  const [selected, select] = useState<number | null>(null);
  const max = Math.max(1, ...days.map(d => d.amount));
  const total = days.reduce((sum, d) => sum + d.amount, 0);
  const date = (iso: string, full: boolean) => new Date(iso).toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta", ...(full ? { day: "numeric", month: "short" } : { weekday: "short" }),
  });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>Penjualan</h2>
        <span className="text-xs text-ink-muted">{selected === null ? "7 hari terakhir" : date(days[selected]!.date, true)}</span>
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight" aria-live="polite">
        {formatRupiah(selected === null ? total : days[selected]!.amount)}
      </p>
      <div className="sales-chart" onMouseLeave={() => select(null)}>
        {days.map(({ date: iso, amount }, i) => (
          <button key={iso} aria-label={date(iso,true) + ", " + formatRupiah(amount)}
            onFocus={() => select(i)} onMouseEnter={() => select(i)} onBlur={() => select(null)}
            onClick={() => select(i)} onKeyDown={e => { if (e.key === "Escape") select(null); }}
            data-highlight={(selected ?? days.length - 1) === i}>
            <span><i style={{ height: (100 * amount / max) + "%" }} /></span>{date(iso, false)}
          </button>
        ))}
      </div>
    </>
  );
}
