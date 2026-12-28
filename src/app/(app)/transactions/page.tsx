import { requireSession } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { listOrders } from "@/lib/services/order-service";
import { db } from "@/lib/db";
import { TransactionsView } from "@/components/transactions/TransactionsView";

export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const session = await requireSession();
  requirePermission(session, "transactions.view");

  const [initialData, storeSettings] = await Promise.all([
    listOrders({ page: 1, pageSize: 20 }),
    db.storeSetting.findFirst(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Riwayat Transaksi</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Daftar seluruh transaksi kasir, pembayaran, status pesanan, dan cetak ulang struk.
          </p>
        </div>
      </div>

      <TransactionsView canDelete={session.user.role === "OWNER"} initialData={initialData} storeSettings={storeSettings} />
    </div>
  );
}
