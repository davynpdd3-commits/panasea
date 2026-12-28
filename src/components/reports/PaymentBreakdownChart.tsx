"use client";

import React, { useState } from "react";
import { PaymentBreakdownItem } from "@/lib/types/report-types";
import { CreditCard, WalletCards } from "lucide-react";

interface PaymentBreakdownChartProps {
  data: PaymentBreakdownItem[];
}

const formatIDR = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

const METHOD_LABELS: Record<string, string> = {
  CASH: "Tunai (Cash)",
  QRIS: "QRIS",
  TRANSFER: "Transfer Bank",
  DEBIT: "Kartu Debit",
  CREDIT: "Kartu Kredit",
};

const METHOD_COLORS: Record<string, string> = {
  CASH: "#B65F4A",     // Terracotta
  QRIS: "#5B7A52",     // Olive green
  TRANSFER: "#CC9A4F", // Caramel gold
  DEBIT: "#4E6E80",    // Slate blue
  CREDIT: "#7A3F32",   // Deep terracotta
};

const FALLBACK_COLORS = ["#95897B", "#A6432D", "#6B5D4F", "#B8863E"];

export default function PaymentBreakdownChart({ data }: PaymentBreakdownChartProps) {
  const [hoveredMethod, setHoveredMethod] = useState<string | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="bg-surface rounded-xl border border-border p-6 shadow-subtle">
        <div className="flex items-center gap-2.5 pb-3 border-b border-border text-ink mb-6">
          <div className="p-2 rounded-lg bg-coffee-50 text-coffee-700">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-base text-ink">Metode Pembayaran</h2>
            <p className="text-xs text-ink-muted">Proporsi pembayaran transaksi yang telah diselesaikan (PAID)</p>
          </div>
        </div>
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <div className="p-3 bg-cream rounded-full mb-3 text-ink-subtle">
            <WalletCards className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-ink">Belum ada data pembayaran</p>
          <p className="text-xs text-ink-muted mt-1 max-w-sm">
            Tidak ada pembayaran terkonfirmasi pada periode yang dipilih.
          </p>
        </div>
      </div>
    );
  }

  const total = data.reduce((sum, d) => sum + d.amount, 0) || 1;
  const radius = 65;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  const itemsWithMetrics = data.map((item, i) => {
    const color =
      METHOD_COLORS[item.method] || FALLBACK_COLORS[i % FALLBACK_COLORS.length];
    const label = METHOD_LABELS[item.method] || item.method;
    const percentage = ((item.amount / total) * 100);
    const strokeDash = (percentage / 100) * circumference;
    const strokeOffset = (cumulative / total) * circumference;
    cumulative += item.amount;

    return {
      ...item,
      color,
      label,
      percentage,
      strokeDash,
      strokeOffset,
    };
  });

  return (
    <div className="bg-surface rounded-xl border border-border p-6 shadow-subtle">
      {/* Header */}
      <div className="flex items-center gap-2.5 pb-4 border-b border-border text-ink mb-4">
        <div className="p-2 rounded-lg bg-coffee-50 text-coffee-700">
          <CreditCard className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-display font-bold text-base text-ink">Metode Pembayaran</h2>
          <p className="text-xs text-ink-muted">Distribusi omzet berdasarkan saluran pembayaran (PAID)</p>
        </div>
      </div>

      {/* Donut + Legend Content */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-8 pt-2">
        {/* SVG Donut */}
        <div className="relative flex items-center justify-center shrink-0">
          <svg width={180} height={180} viewBox="0 0 180 180" className="transform -rotate-90">
            {/* Background ring */}
            <circle
              r={radius}
              cx={90}
              cy={90}
              fill="transparent"
              stroke="#EDE5D4"
              strokeWidth={24}
            />
            {itemsWithMetrics.map((item) => {
              const isHovered = hoveredMethod === item.method;
              return (
                <circle
                  key={item.method}
                  r={radius}
                  cx={90}
                  cy={90}
                  fill="transparent"
                  stroke={item.color}
                  strokeWidth={isHovered ? 28 : 24}
                  strokeDasharray={`${item.strokeDash} ${circumference}`}
                  strokeDashoffset={-item.strokeOffset}
                  className="transition-all duration-200 cursor-pointer"
                  onMouseEnter={() => setHoveredMethod(item.method)}
                  onMouseLeave={() => setHoveredMethod(null)}
                />
              );
            })}
          </svg>

          {/* Donut center label */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
            <span className="text-[10px] uppercase font-semibold text-ink-subtle">Total Omzet</span>
            <span className="text-xs font-bold text-ink leading-tight mt-0.5">
              {formatIDR(total)}
            </span>
          </div>
        </div>

        {/* Legend List */}
        <div className="flex-1 w-full space-y-3">
          {itemsWithMetrics.map((item) => {
            const isHovered = hoveredMethod === item.method;
            return (
              <div
                key={item.method}
                className={`flex items-center justify-between p-2.5 rounded-lg border transition-all cursor-pointer ${
                  isHovered
                    ? "bg-coffee-50/60 border-coffee-200 shadow-xs"
                    : "bg-surface border-border/60 hover:bg-cream/40"
                }`}
                onMouseEnter={() => setHoveredMethod(item.method)}
                onMouseLeave={() => setHoveredMethod(null)}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <div className="truncate">
                    <p className="text-xs font-semibold text-ink truncate">{item.label}</p>
                    <p className="text-[11px] text-ink-subtle">{item.percentage.toFixed(1)}%</p>
                  </div>
                </div>

                <div className="text-right shrink-0 ml-2">
                  <p className="text-xs font-bold text-ink">{formatIDR(item.amount)}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
