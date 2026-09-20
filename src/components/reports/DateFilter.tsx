"use client";

import { useState, useEffect, useCallback } from "react";
import { Calendar, Filter, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DateRange {
  from: string;
  to: string;
}

interface DateFilterProps {
  onChange: (range: DateRange) => void;
  selectedRange?: DateRange;
}

// Local date format YYYY-MM-DD to prevent UTC off-by-one in Asia/Jakarta
function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Indonesian readable date display
function formatReadableDate(iso: string): string {
  if (!iso) return "";
  const [y = 2026, m = 1, d = 1] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

type PresetType = "today" | "last7" | "month" | "custom";

export default function DateFilter({ onChange }: DateFilterProps) {
  const [preset, setPreset] = useState<PresetType>("today");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [activeLabel, setActiveLabel] = useState("");

  const handlePreset = useCallback(
    (p: PresetType) => {
      setPreset(p);
      const today = new Date();
      if (p === "today") {
        const iso = formatLocalDate(today);
        setActiveLabel("Hari Ini");
        onChange({ from: iso, to: iso });
      } else if (p === "last7") {
        const toDate = formatLocalDate(today);
        const fromDateObj = new Date(today);
        fromDateObj.setDate(today.getDate() - 6);
        const fromDate = formatLocalDate(fromDateObj);
        setActiveLabel("7 Hari Terakhir");
        onChange({ from: fromDate, to: toDate });
      } else if (p === "month") {
        const start = new Date(today.getFullYear(), today.getMonth(), 1);
        const startISO = formatLocalDate(start);
        const todayISO = formatLocalDate(today);
        setActiveLabel("Bulan Ini");
        onChange({ from: startISO, to: todayISO });
      } else if (p === "custom") {
        const iso = formatLocalDate(today);
        if (!customFrom) setCustomFrom(iso);
        if (!customTo) setCustomTo(iso);
      }
    },
    [onChange, customFrom, customTo]
  );

  // Initialize with "today" on mount
  useEffect(() => {
    handlePreset("today");
    const todayISO = formatLocalDate(new Date());
    setCustomFrom(todayISO);
    setCustomTo(todayISO);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCustomApply = () => {
    if (customFrom && customTo) {
      if (customFrom > customTo) {
        alert("Tanggal awal tidak boleh melebihi tanggal akhir.");
        return;
      }
      setActiveLabel(`${formatReadableDate(customFrom)} – ${formatReadableDate(customTo)}`);
      onChange({ from: customFrom, to: customTo });
    }
  };

  return (
    <div className="bg-surface rounded-xl border border-border p-4 shadow-subtle flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
      {/* Left side: Preset buttons */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted uppercase tracking-wider">
          <Filter className="w-3.5 h-3.5 text-coffee-700" />
          <span>Periode:</span>
        </div>

        <div className="inline-flex p-1 bg-cream/70 rounded-lg border border-border gap-1 flex-wrap">
          <button
            type="button"
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              preset === "today"
                ? "bg-surface text-coffee-700 font-semibold shadow-xs border border-border/70"
                : "text-ink-muted hover:text-ink"
            }`}
            onClick={() => handlePreset("today")}
          >
            Hari Ini
          </button>
          <button
            type="button"
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              preset === "last7"
                ? "bg-surface text-coffee-700 font-semibold shadow-xs border border-border/70"
                : "text-ink-muted hover:text-ink"
            }`}
            onClick={() => handlePreset("last7")}
          >
            7 Hari Terakhir
          </button>
          <button
            type="button"
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              preset === "month"
                ? "bg-surface text-coffee-700 font-semibold shadow-xs border border-border/70"
                : "text-ink-muted hover:text-ink"
            }`}
            onClick={() => handlePreset("month")}
          >
            Bulan Ini
          </button>
          <button
            type="button"
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              preset === "custom"
                ? "bg-surface text-coffee-700 font-semibold shadow-xs border border-border/70"
                : "text-ink-muted hover:text-ink"
            }`}
            onClick={() => handlePreset("custom")}
          >
            Kustom
          </button>
        </div>
      </div>

      {/* Right side: Custom inputs or active range badge */}
      <div className="flex items-center gap-2 flex-wrap">
        {preset === "custom" ? (
          <div className="flex items-center gap-2 flex-wrap bg-cream/40 p-1.5 rounded-lg border border-border/80">
            <input
              type="date"
              aria-label="Tanggal awal"
              className="text-xs bg-surface border border-border rounded-md px-2.5 py-1 text-ink focus:outline-none focus:ring-1 focus:ring-coffee-600 focus:border-coffee-600"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
            />
            <ArrowRight className="w-3.5 h-3.5 text-ink-subtle shrink-0" />
            <input
              type="date"
              aria-label="Tanggal akhir"
              className="text-xs bg-surface border border-border rounded-md px-2.5 py-1 text-ink focus:outline-none focus:ring-1 focus:ring-coffee-600 focus:border-coffee-600"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="h-7 px-3 text-xs bg-coffee-600 hover:bg-coffee-700 text-surface"
              onClick={handleCustomApply}
            >
              Terapkan
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-coffee-50/70 border border-coffee-100 text-xs text-coffee-700 font-medium">
            <Calendar className="w-3.5 h-3.5 text-coffee-700 shrink-0" />
            <span>{activeLabel}</span>
          </div>
        )}
      </div>
    </div>
  );
}
