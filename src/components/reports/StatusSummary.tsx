"use client";

import React from "react";
import { CheckCircle2, XCircle, Clock, PauseCircle, FileEdit, ClipboardList } from "lucide-react";

interface StatusSummaryProps {
  counts: Record<string, number>;
}

interface StatusMeta {
  label: string;
  desc: string;
  icon: React.ReactNode;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

const STATUS_CONFIG: Record<string, StatusMeta> = {
  COMPLETED: {
    label: "Selesai",
    desc: "Transaksi tuntas & lunas",
    icon: <CheckCircle2 className="w-4 h-4 text-success" />,
    bgClass: "bg-success-bg",
    textClass: "text-success",
    borderClass: "border-success/30",
  },
  OPEN: {
    label: "Aktif",
    desc: "Sedang diproses kasir",
    icon: <Clock className="w-4 h-4 text-info" />,
    bgClass: "bg-info-bg",
    textClass: "text-info",
    borderClass: "border-info/30",
  },
  HELD: {
    label: "Ditahan",
    desc: "Disimpan sementara",
    icon: <PauseCircle className="w-4 h-4 text-warning" />,
    bgClass: "bg-warning-bg",
    textClass: "text-warning",
    borderClass: "border-warning/30",
  },
  CANCELLED: {
    label: "Dibatalkan",
    desc: "Pesanan dibatalkan/void",
    icon: <XCircle className="w-4 h-4 text-danger" />,
    bgClass: "bg-danger-bg",
    textClass: "text-danger",
    borderClass: "border-danger/30",
  },
  DRAFT: {
    label: "Draft",
    desc: "Baru dibuka di kasir",
    icon: <FileEdit className="w-4 h-4 text-ink-muted" />,
    bgClass: "bg-cream/60",
    textClass: "text-ink-muted",
    borderClass: "border-border",
  },
};

export default function StatusSummary({ counts }: StatusSummaryProps) {
  const entries = Object.entries(counts || {});
  const totalOrders = entries.reduce((acc, [, val]) => acc + val, 0);

  if (!entries.length) {
    return (
      <div className="bg-surface rounded-xl border border-border p-6 shadow-subtle">
        <div className="flex items-center gap-2.5 pb-3 border-b border-border text-ink mb-6">
          <div className="p-2 rounded-lg bg-coffee-50 text-coffee-700">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-base text-ink">Status Pesanan</h2>
            <p className="text-xs text-ink-muted">Distribusi status seluruh pesanan kasir pada periode terpilih</p>
          </div>
        </div>
        <p className="text-center text-xs text-ink-muted py-8">
          Belum ada riwayat status pesanan pada periode ini.
        </p>
      </div>
    );
  }

  // Define preferred display order
  const orderOrder = ["COMPLETED", "OPEN", "HELD", "CANCELLED", "DRAFT"];
  const sortedEntries = [...entries].sort((a, b) => {
    const idxA = orderOrder.indexOf(a[0]);
    const idxB = orderOrder.indexOf(b[0]);
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
  });

  return (
    <div className="bg-surface rounded-xl border border-border p-6 shadow-subtle">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border mb-4">
        <div className="flex items-center gap-2.5 text-ink">
          <div className="p-2 rounded-lg bg-coffee-50 text-coffee-700">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-base text-ink">Status Seluruh Pesanan</h2>
            <p className="text-xs text-ink-muted">Rekap status pesanan (termasuk open, hold, dan batal)</p>
          </div>
        </div>
        <div className="text-xs bg-cream/60 px-3 py-1.5 rounded-lg border border-border self-start sm:self-auto">
          <span className="text-ink-subtle">Total Pesanan Dibuat: </span>
          <span className="font-semibold text-ink">{totalOrders.toLocaleString("id-ID")}</span>
        </div>
      </div>

      {/* Status Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {sortedEntries.map(([status, count]) => {
          const meta = STATUS_CONFIG[status] || {
            label: status,
            desc: "Pesanan",
            icon: <ClipboardList className="w-4 h-4 text-ink-muted" />,
            bgClass: "bg-cream/40",
            textClass: "text-ink",
            borderClass: "border-border",
          };

          const pct = totalOrders > 0 ? ((count / totalOrders) * 100).toFixed(0) : "0";

          return (
            <div
              key={status}
              className={`p-3.5 rounded-xl border ${meta.borderClass} ${meta.bgClass} flex flex-col justify-between transition-all`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink truncate">{meta.label}</span>
                {meta.icon}
              </div>

              <div className="mt-3">
                <p className="text-2xl font-display font-bold text-ink">
                  {count.toLocaleString("id-ID")}
                </p>
                <div className="flex items-center justify-between mt-1 text-[11px] text-ink-muted">
                  <span>{pct}% total</span>
                  <span className="text-ink-subtle">{meta.desc}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
