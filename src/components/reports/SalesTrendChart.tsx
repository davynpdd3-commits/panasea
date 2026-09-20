"use client";

import React, { useState } from "react";
import { DailySale } from "@/lib/types/report-types";
import { TrendingUp, CalendarX2 } from "lucide-react";

interface SalesTrendChartProps {
  data: DailySale[];
}

const formatIDR = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

function formatAxisIDR(num: number): string {
  if (num >= 1_000_000_000) {
    return `${(num / 1_000_000_000).toFixed(1).replace(".0", "")} M`;
  }
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(".0", "")} jt`;
  }
  if (num >= 1_000) {
    return `${Math.round(num / 1_000)} rb`;
  }
  return num === 0 ? "Rp 0" : `${num}`;
}

function formatXDate(isoDate: string): string {
  if (!isoDate) return "";
  const [y = 2026, m = 1, d = 1] = isoDate.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(date);
}

export default function SalesTrendChart({ data }: SalesTrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="bg-surface rounded-xl border border-border p-6 shadow-subtle">
        <div className="flex items-center gap-2.5 pb-3 border-b border-border text-ink mb-6">
          <div className="p-2 rounded-lg bg-coffee-50 text-coffee-700">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-base text-ink">Tren Penjualan Harian</h2>
            <p className="text-xs text-ink-muted">Perkembangan omzet penjualan harian dalam periode terpilih</p>
          </div>
        </div>
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="p-3 bg-cream rounded-full mb-3 text-ink-subtle">
            <CalendarX2 className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-ink">Belum ada transaksi penjualan</p>
          <p className="text-xs text-ink-muted mt-1 max-w-sm">
            Tidak ada transaksi berstatus PAID pada rentang tanggal yang dipilih.
          </p>
        </div>
      </div>
    );
  }

  // Dimensions
  const width = 700;
  const height = 280;
  const paddingLeft = 65;
  const paddingRight = 25;
  const paddingTop = 30;
  const paddingBottom = 45;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const amounts = data.map((d) => d.amount);
  const totalPeriodRevenue = amounts.reduce((a, b) => a + b, 0);
  const avgDailyRevenue = Math.round(totalPeriodRevenue / (data.length || 1));
  const rawMax = Math.max(...amounts, 0);
  // Give 15% headroom for top padding
  const maxY = rawMax > 0 ? Math.ceil(rawMax * 1.15) : 10000;
  const minY = 0;
  const yRange = maxY - minY || 1;

  const stepX = data.length > 1 ? chartWidth / (data.length - 1) : chartWidth;

  const points = data.map((d, i) => {
    const x = data.length === 1 ? paddingLeft + chartWidth / 2 : paddingLeft + i * stepX;
    const y = paddingTop + ((maxY - d.amount) / yRange) * chartHeight;
    return { x, y, data: d };
  });

  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  if (!firstPoint || !lastPoint) {
    return null;
  }

  const pathD = points.length === 1
    ? `M ${paddingLeft} ${firstPoint.y} L ${paddingLeft + chartWidth} ${firstPoint.y}`
    : `M ${points.map((p) => `${p.x},${p.y}`).join(" L ")}`;

  // Area under line
  const areaD = points.length === 1
    ? `M ${paddingLeft} ${firstPoint.y} L ${paddingLeft + chartWidth} ${firstPoint.y} L ${paddingLeft + chartWidth} ${height - paddingBottom} L ${paddingLeft} ${height - paddingBottom} Z`
    : `M ${firstPoint.x},${firstPoint.y} L ${points.map((p) => `${p.x},${p.y}`).join(" L ")} L ${lastPoint.x},${height - paddingBottom} L ${firstPoint.x},${height - paddingBottom} Z`;

  // X-axis label frequency to avoid crowding
  const labelInterval = Math.max(1, Math.ceil(data.length / 7));

  return (
    <div className="bg-surface rounded-xl border border-border p-6 shadow-subtle">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border mb-4">
        <div className="flex items-center gap-2.5 text-ink">
          <div className="p-2 rounded-lg bg-coffee-50 text-coffee-700">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-base text-ink">Tren Penjualan Harian</h2>
            <p className="text-xs text-ink-muted">Perkembangan omzet penjualan harian dalam periode terpilih</p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="bg-cream/60 px-3 py-1.5 rounded-lg border border-border">
            <span className="text-ink-subtle">Total Omzet: </span>
            <span className="font-semibold text-coffee-700">{formatIDR(totalPeriodRevenue)}</span>
          </div>
          <div className="bg-cream/60 px-3 py-1.5 rounded-lg border border-border">
            <span className="text-ink-subtle">Rata-rata/Hari: </span>
            <span className="font-semibold text-ink">{formatIDR(avgDailyRevenue)}</span>
          </div>
        </div>
      </div>

      {/* SVG Line Chart */}
      <div className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[550px]"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <linearGradient id="terracottaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#B65F4A" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#B65F4A" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Grid lines (horizontal) */}
          {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
            const y = paddingTop + pct * chartHeight;
            const value = Math.round(maxY - pct * yRange);
            return (
              <g key={`grid-${idx}`}>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={width - paddingRight}
                  y2={y}
                  stroke="#EFE8DC"
                  strokeDasharray={pct === 1 ? "0" : "3,3"}
                  strokeWidth="1"
                />
                <text
                  x={paddingLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#95897B"
                  fontFamily="inherit"
                >
                  {formatAxisIDR(value)}
                </text>
              </g>
            );
          })}

          {/* Area fill */}
          <path d={areaD} fill="url(#terracottaGradient)" />

          {/* Line stroke */}
          <path
            d={pathD}
            fill="none"
            stroke="#B65F4A"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* X axis baseline */}
          <line
            x1={paddingLeft}
            y1={height - paddingBottom}
            x2={width - paddingRight}
            y2={height - paddingBottom}
            stroke="#DCD1BC"
            strokeWidth="1.5"
          />

          {/* Data points & X labels */}
          {points.map((pt, i) => {
            const isHovered = hoveredIdx === i;
            const showLabel = i % labelInterval === 0 || i === points.length - 1;

            return (
              <g key={`pt-${i}`} className="cursor-pointer">
                {/* Vertical hover guide line */}
                {isHovered && (
                  <line
                    x1={pt.x}
                    y1={paddingTop}
                    x2={pt.x}
                    y2={height - paddingBottom}
                    stroke="#B65F4A"
                    strokeWidth="1"
                    strokeDasharray="3,3"
                  />
                )}

                {/* X axis date label */}
                {showLabel && (
                  <text
                    x={pt.x}
                    y={height - paddingBottom + 18}
                    textAnchor="middle"
                    fontSize="11"
                    fill="#6B5D4F"
                    fontWeight="500"
                  >
                    {formatXDate(pt.data.date)}
                  </text>
                )}

                {/* Larger transparent hover target */}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={12}
                  fill="transparent"
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />

                {/* Visible dot */}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 6 : 4}
                  fill={isHovered ? "#7A3F32" : "#B65F4A"}
                  stroke="#FFFCF6"
                  strokeWidth="2"
                  className="transition-all duration-150"
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              </g>
            );
          })}

          {/* Active tooltip on hover */}
          {hoveredIdx !== null && points[hoveredIdx] && (
            <g
              transform={`translate(${Math.min(
                Math.max(points[hoveredIdx].x - 55, paddingLeft),
                width - paddingRight - 110
              )}, ${Math.max(points[hoveredIdx].y - 45, 5)})`}
              pointerEvents="none"
            >
              <rect
                width="110"
                height="38"
                rx="6"
                fill="#2C1D12"
                fillOpacity="0.92"
              />
              <text x="55" y="15" textAnchor="middle" fill="#EDE5D4" fontSize="10">
                {formatXDate(points[hoveredIdx].data.date)}
              </text>
              <text x="55" y="30" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="bold">
                {formatIDR(points[hoveredIdx].data.amount)}
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
