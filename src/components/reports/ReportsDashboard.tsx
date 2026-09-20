"use client";

import { useEffect, useState, useCallback } from "react";
import { ReportResponse } from "@/lib/types/report-types";
import DateFilter from "@/components/reports/DateFilter";
import SummaryCard from "@/components/reports/SummaryCard";
import SalesTrendChart from "@/components/reports/SalesTrendChart";
import TopProductsTable from "@/components/reports/TopProductsTable";
import PaymentBreakdownChart from "@/components/reports/PaymentBreakdownChart";
import StatusSummary from "@/components/reports/StatusSummary";
import { LoadingState } from "@/components/states/LoadingState";
import { ErrorState } from "@/components/states/ErrorState";
import { EmptyState } from "@/components/states/EmptyState";
import { TrendingUp, Receipt, Calculator, ShoppingBag, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

// Helper to format IDR currency without decimal cents
const formatIDR = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

// Helper for local date string YYYY-MM-DD (Asia/Jakarta safe)
function getTodayLocalDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function ReportsDashboard() {
  const [from, setFrom] = useState<string>("");
  const [to, setTo] = useState<string>("");
  const [data, setData] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = useCallback(async (fromDate: string, toDate: string) => {
    if (!fromDate || !toDate) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/reports/sales?from=${fromDate}&to=${toDate}`);
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`Gagal memuat data laporan (${res.status}): ${txt}`);
      }
      const json = (await res.json()) as ReportResponse;
      setData(json);
    } catch (e: any) {
      setError(e.message || "Terjadi kesalahan saat memuat data laporan.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initialize with today's local date
  useEffect(() => {
    const today = getTodayLocalDate();
    setFrom(today);
    setTo(today);
  }, []);

  // When from/to change, fetch report
  useEffect(() => {
    if (from && to) {
      fetchReport(from, to);
    }
  }, [from, to, fetchReport]);

  const handleFilterChange = (range: { from: string; to: string }) => {
    setFrom(range.from);
    setTo(range.to);
  };

  const handleRefresh = () => {
    if (from && to) {
      fetchReport(from, to);
    }
  };

  const hasData =
    data &&
    (data.summary.transactionCount > 0 ||
      data.summary.revenue > 0 ||
      data.daily.length > 0 ||
      data.topProducts.length > 0);

  return (
    <div className="space-y-6">
      {/* Top Filter & Refresh Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1">
          <DateFilter onChange={handleFilterChange} />
        </div>
        <div className="self-end sm:self-auto shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleRefresh}
            disabled={loading}
            className="flex items-center gap-1.5 h-10 px-3 bg-surface border-border text-ink hover:bg-cream/50"
          >
            <RotateCw className={`w-4 h-4 text-coffee-700 ${loading ? "animate-spin" : ""}`} />
            <span className="text-xs font-medium">Segarkan</span>
          </Button>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="bg-surface rounded-xl border border-border p-12 shadow-subtle flex justify-center">
          <LoadingState label="Memuat data laporan penjualan..." />
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <ErrorState
          title="Gagal Memuat Laporan Penjualan"
          message={error}
          onRetry={() => fetchReport(from, to)}
        />
      )}

      {/* Empty State when no transactions found */}
      {!loading && !error && data && !hasData && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <SummaryCard
              title="Total Omzet"
              value={formatIDR(0)}
              subtitle="Pendapatan kotor (PAID)"
              icon={<TrendingUp className="w-5 h-5" />}
            />
            <SummaryCard
              title="Total Transaksi"
              value="0"
              subtitle="Transaksi lunas berhasil"
              icon={<Receipt className="w-5 h-5" />}
            />
            <SummaryCard
              title="Rata-rata Transaksi"
              value={formatIDR(0)}
              subtitle="Per struk transaksi"
              icon={<Calculator className="w-5 h-5" />}
            />
            <SummaryCard
              title="Total Item Terjual"
              value="0"
              subtitle="Kuantitas menu terjual"
              icon={<ShoppingBag className="w-5 h-5" />}
            />
          </div>

          <EmptyState
            title="Tidak Ada Data Penjualan"
            description="Belum ada transaksi berstatus PAID pada rentang tanggal ini. Silakan pilih rentang tanggal lain atau gunakan filter 7 Hari / Bulan Ini."
          />
        </div>
      )}

      {/* Report Data Display */}
      {!loading && !error && data && hasData && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <SummaryCard
              title="Total Omzet"
              value={formatIDR(data.summary.revenue)}
              subtitle="Pendapatan kotor (PAID)"
              icon={<TrendingUp className="w-5 h-5" />}
            />
            <SummaryCard
              title="Total Transaksi"
              value={data.summary.transactionCount.toLocaleString("id-ID")}
              subtitle="Transaksi lunas berhasil"
              icon={<Receipt className="w-5 h-5" />}
            />
            <SummaryCard
              title="Rata-rata Transaksi"
              value={formatIDR(data.summary.avgTransaction)}
              subtitle="Per struk transaksi"
              icon={<Calculator className="w-5 h-5" />}
            />
            <SummaryCard
              title="Total Item Terjual"
              value={data.summary.totalItemsSold.toLocaleString("id-ID")}
              subtitle="Kuantitas menu terjual"
              icon={<ShoppingBag className="w-5 h-5" />}
            />
          </div>

          {/* Sales Trend Chart */}
          <SalesTrendChart data={data.daily} />

          {/* Top Products & Payment Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <TopProductsTable products={data.topProducts} />
            <PaymentBreakdownChart data={data.paymentBreakdown} />
          </div>

          {/* Status Summary */}
          <StatusSummary counts={data.statusCounts} />
        </>
      )}
    </div>
  );
}
