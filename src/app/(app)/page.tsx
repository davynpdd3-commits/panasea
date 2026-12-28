import Link from "next/link";
import { ArrowUpRight, ArrowRight, Store, Coffee, Boxes, QrCode, Banknote } from "lucide-react";
import { SystemStatusPanel } from "@/components/dashboard/SystemStatusPanel";
import { CoffeePrint } from "@/components/dashboard/CoffeePrint";
import { SalesChart } from "@/components/dashboard/SalesChart";
import { MotionCard } from "@/components/ui/motion-card";
import { getCurrentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { businessDay, dayStart } from "@/lib/business-day";
import { countLowStock } from "@/lib/services/inventory-service";
import { getOwnerDashboardStats } from "@/lib/services/shift-service";
import { getDailySales } from "@/lib/services/report-service";
import { formatRupiah } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getCurrentSession();
  if (!session) return null;
  const { user } = session;
  const can = (key: string) => user.permissions.includes(key);
  const owner = can("dashboard.owner") || user.role === "OWNER";
  const now = new Date();
  const today = businessDay(now);
  const [products, low, stats, days] = await Promise.all([
    can("products.view") ? db.product.count({ where: { isActive: true } }) : null,
    can("inventory.view") ? countLowStock() : null,
    owner ? getOwnerDashboardStats() : null,
    owner ? getDailySales({ from: businessDay(dayStart(today, -6)), to: today }) : null,
  ]);
  const hour = (now.getUTCHours() + 7) % 24;
  const greeting = hour < 4 || hour >= 18 ? "malam" : hour < 11 ? "pagi" : hour < 15 ? "siang" : "sore";
  const cash = stats?.revenueToday ? Math.round(stats.cashRevenue / stats.revenueToday * 100) : 0;
  return (
    <div className="overview">
      <header className="overview-head">
        <div className="min-w-0">
          <p>{now.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
          <h1>Selamat {greeting}, {user.name.trim().split(/\s+/)[0]}<span>.</span></h1>
        </div>
        {can("pos.access") && <Link href="/pos" className="open-counter"><Store size={17}/> Buka Kasir <ArrowUpRight size={17} /></Link>}
      </header>
      <div className="overview-grid">
        <MotionCard className="overview-card turnover">
          <CoffeePrint />
          <p>{stats ? "Omzet hari ini" : "Panasea Coffee"}</p>
          <strong>{stats ? formatRupiah(stats.revenueToday) : "Kasir"}</strong>
          {stats ? <p>{stats.transactionCount} transaksi lunas</p> :
            can("pos.access") && <Link href="/pos" className="underline">Mulai pesanan</Link>}
        </MotionCard>
        {stats && (
          <MotionCard className="overview-card payments" index={1}>
            <h2>Pembayaran hari ini</h2>
            <div className="payment-split">
              <span style={{width: cash + "%"}} />
              <span style={{width: stats.revenueToday ? 100 - cash + "%" : 0}} />
            </div>
            <div><Banknote />Tunai <strong>{formatRupiah(stats.cashRevenue)}</strong><small>{cash}%</small></div>
            <div><QrCode />QRIS <strong>{formatRupiah(stats.qrisRevenue)}</strong><small>{stats.revenueToday ? 100 - cash : 0}%</small></div>
          </MotionCard>
        )}
        {days && <MotionCard className="overview-card" index={2}><SalesChart days={days} /></MotionCard>}
        {stats && (
          <MotionCard className="overview-card best" index={3}>
            <div className="flex items-center justify-between gap-2">
              <h2>Terlaris hari ini</h2>
              {can("reports.view") && <Link href="/reports">Laporan <ArrowUpRight size={15}/></Link>}
            </div>
            {stats.topProducts.length === 0 && <p className="empty-rank">Belum ada penjualan hari ini.</p>}
            <ol>
              {stats.topProducts.map((item, i) => (
                <li key={item.productId}><span>0{i+1}</span><b>{item.name}</b><span>{item.quantity} terjual</span></li>
              ))}
            </ol>
          </MotionCard>
        )}
        {(products !== null || low !== null) && (
          <MotionCard className="overview-card shortcuts" index={4}>
            {products !== null && <Link href="/products"><Coffee /><span>Produk aktif</span><b>{products}</b><ArrowRight /></Link>}
            {low !== null && <Link href="/inventory?status=low"><Boxes /><span>Stok menipis</span><b>{low} bahan</b><ArrowRight /></Link>}
          </MotionCard>
        )}
      </div>
      <details className="mt-5 text-xs text-ink-muted">
        <summary className="w-fit cursor-pointer py-2">Status sistem</summary>
        <SystemStatusPanel />
      </details>
    </div>
  );
}
