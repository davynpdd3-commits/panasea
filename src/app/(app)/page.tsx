import Link from "next/link";
import { SystemStatusPanel } from "@/components/dashboard/SystemStatusPanel";
import { EmptyState } from "@/components/states/EmptyState";
import { getCurrentSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { countLowStock } from "@/lib/services/inventory-service";
import { getOwnerDashboardStats } from "@/lib/services/shift-service";
import { formatRupiah } from "@/lib/utils";
import {
  TrendingUp,
  CreditCard,
  Banknote,
  ShoppingBag,
  Package,
  AlertTriangle,
  Award,
  ArrowRight,
} from "lucide-react";

export const dynamic = "force-dynamic";

const ROLE_LABELS: Record<string, string> = {
  OWNER: "Owner / Pemilik",
  CASHIER: "Kasir Operasional",
};

export default async function DashboardPage() {
  const session = await getCurrentSession();
  const user = session?.user;

  const isOwner = Boolean(
    session && (hasPermission(session, "dashboard.owner") || user?.role === "OWNER")
  );
  const canViewInventory = Boolean(session && hasPermission(session, "inventory.view"));
  const canViewProducts = Boolean(session && hasPermission(session, "products.view"));

  const [activeProductCount, lowStockCount, ownerStats] = await Promise.all([
    canViewProducts ? db.product.count({ where: { isActive: true } }) : Promise.resolve(null),
    canViewInventory ? countLowStock() : Promise.resolve(null),
    isOwner ? getOwnerDashboardStats() : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Dashboard</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {user ? (
              <span>
                Selamat datang kembali, <strong>{user.name}</strong> (
                {ROLE_LABELS[user.role] ?? user.role}).
              </span>
            ) : (
              "Sistem Point of Sale & Manajemen Toko PANASEA."
            )}
          </p>
        </div>

        {session && hasPermission(session, "pos.access") && (
          <Link
            href="/pos"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-coffee-600 hover:bg-coffee-700 text-white font-semibold text-sm transition-all shadow-sm hover:shadow active:scale-98 self-start sm:self-auto"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Buka Kasir (POS)</span>
          </Link>
        )}
      </header>

      {/* OWNER ONLY FINANCIAL WIDGETS */}
      {isOwner && ownerStats && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-coffee-600" />
              <span>Statistik Penjualan Hari Ini</span>
            </h2>
            <span className="text-xs text-ink-muted">
              {new Date().toLocaleDateString("id-ID", {
          timeZone: "Asia/Jakarta",
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Revenue */}
            <div className="bg-surface p-5 rounded-2xl border border-coffee-200/80 shadow-xs relative overflow-hidden bg-gradient-to-br from-coffee-50/50 to-surface">
              <div className="flex items-center justify-between text-ink-muted mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-coffee-800">
                  Total Omzet Hari Ini
                </span>
                <span className="p-2 rounded-xl bg-coffee-100/70 text-coffee-700">
                  <TrendingUp className="w-4 h-4" />
                </span>
              </div>
              <p className="text-2xl font-extrabold text-ink tracking-tight font-display">
                {formatRupiah(ownerStats.revenueToday)}
              </p>
              <p className="text-xs text-ink-muted mt-1.5 flex items-center gap-1">
                <span className="font-semibold text-coffee-700">
                  {ownerStats.transactionCount}
                </span>{" "}
                transaksi berhasil
              </p>
            </div>

            {/* Cash Revenue */}
            <div className="bg-surface p-5 rounded-2xl border border-border shadow-xs">
              <div className="flex items-center justify-between text-ink-muted mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                  Pendapatan Tunai (Cash)
                </span>
                <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                  <Banknote className="w-4 h-4" />
                </span>
              </div>
              <p className="text-xl font-bold text-ink tracking-tight font-display">
                {formatRupiah(ownerStats.cashRevenue)}
              </p>
              <p className="text-xs text-ink-muted mt-1.5">
                {ownerStats.revenueToday > 0
                  ? `${Math.round((ownerStats.cashRevenue / ownerStats.revenueToday) * 100)}% dari total omzet`
                  : "0% dari total omzet"}
              </p>
            </div>

            {/* QRIS Revenue */}
            <div className="bg-surface p-5 rounded-2xl border border-border shadow-xs">
              <div className="flex items-center justify-between text-ink-muted mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                  Pendapatan QRIS
                </span>
                <span className="p-2 rounded-xl bg-blue-50 text-blue-600">
                  <CreditCard className="w-4 h-4" />
                </span>
              </div>
              <p className="text-xl font-bold text-ink tracking-tight font-display">
                {formatRupiah(ownerStats.qrisRevenue)}
              </p>
              <p className="text-xs text-ink-muted mt-1.5">
                {ownerStats.revenueToday > 0
                  ? `${Math.round((ownerStats.qrisRevenue / ownerStats.revenueToday) * 100)}% dari total omzet`
                  : "0% dari total omzet"}
              </p>
            </div>

            {/* Inventory Quick Alert */}
            <div className="bg-surface p-5 rounded-2xl border border-border shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-ink-muted mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                  Peringatan Stok Bahan
                </span>
                <span className="p-2 rounded-xl bg-amber-50 text-amber-600">
                  <AlertTriangle className="w-4 h-4" />
                </span>
              </div>
              <div>
                <p className="text-xl font-bold text-ink tracking-tight">
                  {lowStockCount === 0 ? "Stok Aman" : `${lowStockCount} Bahan Menipis atau Habis`}
                </p>
                {lowStockCount && lowStockCount > 0 ? (
                  <Link
                    href="/inventory?status=low"
                    className="text-xs text-amber-700 font-medium hover:underline inline-flex items-center gap-1 mt-1"
                  >
                    Periksa inventori <ArrowRight className="w-3 h-3" />
                  </Link>
                ) : (
                  <p className="text-xs text-emerald-600 mt-1">Seluruh bahan baku mencukupi</p>
                )}
              </div>
            </div>
          </div>

          {/* Top 5 Products Table */}
          <div className="bg-surface rounded-2xl border border-border overflow-hidden shadow-xs">
            <div className="p-4 border-b border-border bg-cream/40 flex items-center justify-between">
              <h3 className="font-semibold text-sm text-ink flex items-center gap-2">
                <Award className="w-4 h-4 text-coffee-600" />
                <span>5 Produk Terlaris Hari Ini</span>
              </h3>
              <Link
                href="/reports"
                className="text-xs text-coffee-700 font-medium hover:underline inline-flex items-center gap-1"
              >
                Lihat Laporan Lengkap <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {ownerStats.topProducts.length === 0 ? (
              <div className="p-8 text-center text-xs text-ink-muted">
                Belum ada produk yang terjual hari ini.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {ownerStats.topProducts.map((p, idx) => (
                  <div
                    key={p.productId}
                    className="p-3.5 px-4 flex items-center justify-between text-sm hover:bg-cream/20 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-coffee-100 text-coffee-800 font-bold text-xs flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="font-medium text-ink">{p.name}</span>
                    </div>
                    <div className="flex items-center gap-6 text-right">
                      <span className="text-xs font-semibold text-coffee-700 bg-coffee-50 px-2.5 py-1 rounded-md border border-coffee-200">
                        {p.quantity} terjual
                      </span>
                      <span className="font-bold text-ink text-sm min-w-[100px]">
                        {formatRupiah(p.revenue)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* OPERATIONAL SUMMARY SECTION */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-ink">Ringkasan Operasional</h2>
        {activeProductCount === null && lowStockCount === null ? (
          <EmptyState
            title="Belum ada data untuk ditampilkan"
            description="Ringkasan operasional akan tampil di sini sesuai akses Anda."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {activeProductCount !== null && (
              <div className="bg-surface p-4 rounded-xl border border-border flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-coffee-50 text-coffee-700">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Katalog Menu Aktif</dt>
                  <dd className="text-lg font-bold text-ink mt-0.5">
                    {activeProductCount} Produk
                  </dd>
                </div>
              </div>
            )}

            {lowStockCount !== null && !isOwner && (
              <div className="bg-surface p-4 rounded-xl border border-border flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-amber-50 text-amber-700">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Bahan Baku Menipis</dt>
                  <dd className="text-lg font-bold text-ink mt-0.5">
                    {lowStockCount === 0 ? (
                      <span className="text-emerald-600">Semua Aman</span>
                    ) : (
                      <Link href="/inventory?status=low" className="text-warning hover:underline">
                        {lowStockCount} Bahan
                      </Link>
                    )}
                  </dd>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* SYSTEM STATUS SECTION */}
      <section className="pt-2 border-t border-border">
        <h2 className="text-sm font-semibold text-ink mb-3">Status Sistem & Basis Data</h2>
        <SystemStatusPanel />
      </section>
    </div>
  );
}
