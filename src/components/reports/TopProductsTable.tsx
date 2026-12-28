"use client";

import React from "react";
import { TopProduct } from "@/lib/types/report-types";
import { Award, PackageX } from "lucide-react";

interface TopProductsTableProps {
  products: TopProduct[];
}

const formatIDR = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

export default function TopProductsTable({ products }: TopProductsTableProps) {
  if (!products || products.length === 0) {
    return (
      <div className="bg-surface rounded-xl border border-border p-6 shadow-subtle">
        <div className="flex items-center gap-2.5 pb-3 border-b border-border text-ink mb-6">
          <div className="p-2 rounded-lg bg-coffee-50 text-coffee-700">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-base text-ink">Produk Terlaris</h2>
            <p className="text-xs text-ink-muted">Peringkat menu berdasarkan kuantitas terjual dan pendapatan</p>
          </div>
        </div>
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <div className="p-3 bg-cream rounded-full mb-3 text-ink-subtle">
            <PackageX className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-ink">Belum ada data produk terjual</p>
          <p className="text-xs text-ink-muted mt-1 max-w-sm">
            Tidak ada item pesanan pada rentang tanggal yang dipilih.
          </p>
        </div>
      </div>
    );
  }

  const maxQty = Math.max(...products.map((p) => p.quantitySold), 1);

  return (
    <div className="bg-surface rounded-xl border border-border p-6 shadow-subtle">
      {/* Header */}
      <div className="flex items-center gap-2.5 pb-4 border-b border-border text-ink mb-4">
        <div className="p-2 rounded-lg bg-coffee-50 text-coffee-700">
          <Award className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-display font-bold text-base text-ink">Produk Terlaris</h2>
          <p className="text-xs text-ink-muted">Peringkat menu berdasarkan kuantitas terjual dan total omzet</p>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-cream/50 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              <th className="py-3 px-4 text-center w-16">#</th>
              <th className="py-3 px-4">Nama Produk</th>
              <th className="py-3 px-4 text-right">Kuantitas</th>
              <th className="py-3 px-4 text-right">Penjualan sebelum diskon</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {products.map((p, idx) => {
              const rank = idx + 1;
              const percent = Math.round((p.quantitySold / maxQty) * 100);

              let rankBadge = (
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-semibold bg-cream text-ink-muted">
                  {rank}
                </span>
              );

              if (rank === 1) {
                rankBadge = (
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 shadow-xs">
                    1
                  </span>
                );
              } else if (rank === 2) {
                rankBadge = (
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold bg-slate-200 text-slate-700 border border-slate-300">
                    2
                  </span>
                );
              } else if (rank === 3) {
                rankBadge = (
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                    3
                  </span>
                );
              }

              return (
                <tr
                  key={p.productId}
                  className="hover:bg-coffee-50/40 transition-colors"
                >
                  <td className="py-3.5 px-4 text-center">{rankBadge}</td>
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-ink">{p.name}</p>
                    <div className="w-full max-w-[140px] bg-cream rounded-full h-1.5 mt-1.5 overflow-hidden">
                      <div
                        className="bg-coffee-600 h-1.5 rounded-full"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-medium text-ink">
                    <span>{p.quantitySold.toLocaleString("id-ID")}</span>
                    <span className="text-xs text-ink-muted ml-1">cup/item</span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-semibold text-coffee-700">
                    {formatIDR(p.revenue)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
