"use client";

import { useState, useEffect, useRef } from "react";
import { formatRupiah } from "@/lib/utils";
import { apiRequest } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useRouter } from "next/navigation";
import { ReceiptModal } from "@/components/pos/ReceiptModal";
import {
  Trash2,
  Search,
  Receipt,
  Calendar,
  Filter,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Printer,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";

interface TransactionsViewProps {
  initialData: {
    items: any[];
    total: number;
    page: number;
    pageSize: number;
  };
  storeSettings?: any;
  canDelete: boolean;
}

const STATUS_LABELS: Record<string, { label: string; bg: string; text: string; icon: any }> = {
  COMPLETED: {
    label: "Selesai",
    bg: "bg-emerald-50 border-emerald-200",
    text: "text-emerald-700",
    icon: CheckCircle2,
  },
  OPEN: {
    label: "Proses Bayar",
    bg: "bg-blue-50 border-blue-200",
    text: "text-blue-700",
    icon: Clock,
  },
  HELD: {
    label: "Tertunda",
    bg: "bg-amber-50 border-amber-200",
    text: "text-amber-700",
    icon: Clock,
  },
  CANCELLED: {
    label: "Dibatalkan",
    bg: "bg-zinc-100 border-zinc-200",
    text: "text-zinc-600",
    icon: XCircle,
  },
  DRAFT: {
    label: "Draft",
    bg: "bg-zinc-100 border-zinc-200",
    text: "text-zinc-600",
    icon: Clock,
  },
};

export function TransactionsView({ initialData, storeSettings, canDelete }: TransactionsViewProps) {
  const [orders, setOrders] = useState<any[]>(initialData.items);
  const [total, setTotal] = useState(initialData.total);
  const [page, setPage] = useState(initialData.page);
  const pageSize = initialData.pageSize;

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);

  // Receipt Modal for selected order
  const [selectedOrderForReceipt, setSelectedOrderForReceipt] = useState<any | null>(null);

  const router = useRouter();
  const { showToast } = useToast();
  const [target, setTarget] = useState<any | null>(null);
  const [reason, setReason] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  async function removeTransaction() {
    if (!canDelete || !target || deleting || !reason.trim()) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await apiRequest("/api/orders/" + target.id, {
        method: "DELETE",
        body: JSON.stringify({
          reason: reason.trim(), expectedUpdatedAt: target.updatedAt,
          expectedStatus: target.status, expectedPayment: target.payment?.status ?? null,
        }),
      });
      setTarget(null);
      showToast("Transaksi " + target.orderNumber + " dihapus.", "success");
      await fetchOrders(orders.length === 1 ? Math.max(1, page - 1) : page);
      router.refresh();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Gagal menghapus transaksi.");
    } finally {
      setDeleting(false);
    }
  }

  const latest = useRef(0);
  const [filterError, setFilterError] = useState("");
  const fetchOrders = async (pageNum: number = page) => {
    const request = ++latest.current;
    if (startDate && endDate && startDate > endDate) {
      setFilterError("Tanggal akhir mendahului tanggal awal.");
      setIsLoading(false);
      setOrders([]);
      setTotal(0);
      return;
    }
    setFilterError("");
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(pageNum));
      params.set("pageSize", String(pageSize));
      if (statusFilter && statusFilter !== "ALL") params.set("status", statusFilter);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      if (startDate) params.set("from", startDate);
      if (endDate) params.set("to", endDate);

      const res = await apiRequest<any>(`/api/orders?${params.toString()}`);
      if (request !== latest.current) return;
      setOrders(res.items || []);
      setTotal(res.total || 0);
      setPage(res.page || 1);
    } catch (e) {
      if (request !== latest.current) return;
      setFilterError("Gagal memuat transaksi. Coba lagi.");
      setOrders([]);
      setTotal(0);
    } finally {
      if (request === latest.current) setIsLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => fetchOrders(1), 240);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, startDate, endDate, searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchOrders(1);
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      {/* Filters and Search Bar */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <form onSubmit={handleSearchSubmit} className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari no. transaksi..."
              className="pl-9 text-xs sm:text-sm bg-cream/40"
            />
          </form>

          {/* Status Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto p-1 bg-cream rounded-lg border border-border/70 shrink-0">
            {["ALL", "COMPLETED", "HELD", "OPEN", "CANCELLED"].map((st) => {
              const isActive = statusFilter === st;
              const labelMap: Record<string, string> = {
                ALL: "Semua",
                COMPLETED: "Selesai",
                HELD: "Tertunda",
                OPEN: "Proses",
                CANCELLED: "Batal",
              };

              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? "bg-surface text-coffee-800 shadow-sm border border-border/60"
                      : "text-ink-subtle hover:text-ink"
                  }`}
                >
                  {labelMap[st] || st}
                </button>
              );
            })}
          </div>
        </div>

        {/* Date Filters */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border/60 text-xs">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-ink-muted" />
            <span className="font-medium text-ink-subtle">Dari:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-coffee-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="font-medium text-ink-subtle">Sampai:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-coffee-500"
            />
          </div>

          {(startDate || endDate || searchQuery || statusFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setStartDate("");
                setEndDate("");
                setSearchQuery("");
                setStatusFilter("ALL");
              }}
              className="text-xs text-warning hover:underline ml-auto"
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {filterError && <p role="alert" className="text-sm text-danger">{filterError}</p>}
      {/* Orders Table */}
      <div className="bg-surface rounded-xl border border-border overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-cream/70 border-b border-border text-ink-subtle font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">No. Transaksi</th>
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Kasir</th>
                <th className="py-3 px-4">Rincian Item</th>
                <th className="py-3 px-4 text-right">Subtotal</th>
                <th className="py-3 px-4 text-right">Diskon</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Metode</th>
                <th className="py-3 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-ink-muted">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-coffee-600" />
                    Memuat data transaksi...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-ink-muted">
                    <Receipt className="w-8 h-8 mx-auto mb-2 text-ink-muted/40" />
                    Tidak ada transaksi yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const defaultStatus = {
                    label: "Draft",
                    bg: "bg-zinc-100 border-zinc-200",
                    text: "text-zinc-600",
                    icon: Clock,
                  };
                  const statusInfo = STATUS_LABELS[order.status] ?? defaultStatus;
                  const StatusIcon = statusInfo.icon;
                  const paymentMethod = order.payment?.paymentMethod || "-";

                  return (
                    <tr key={order.id} className="hover:bg-cream/30 transition-colors">
                      <td className="py-3.5 px-4 font-bold font-mono text-ink">
                        {order.orderNumber}
                        {canDelete && (
                          <button type="button" aria-label={"Hapus transaksi " + order.orderNumber}
                            className="mt-1 flex items-center gap-1 rounded-md px-1 py-2 font-sans text-xs font-medium text-danger hover:bg-danger-bg"
                            onClick={() => { setTarget(order); setDeleteError(""); setReason(""); }}>
                            <Trash2 size={15} /> Hapus
                          </button>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-ink-muted whitespace-nowrap text-xs">
                        {new Date(order.payment?.paidAt ?? order.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta",
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="py-3.5 px-4 text-ink font-medium">
                        {order.cashier?.name || "Kasir"}
                      </td>
                      <td className="py-3.5 px-4 text-ink-muted max-w-[220px]">
                        <div className="truncate">
                          {(order.items || [])
                            .map((it: any) => `${it.quantity}x ${it.product?.name || "Item"}`)
                            .join(", ")}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right text-ink font-medium">
                        {formatRupiah(order.subtotal || order.grandTotal)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-coffee-700 font-medium">
                        {order.discount > 0 ? `-${formatRupiah(order.discount)}` : "-"}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-ink">
                        {formatRupiah(order.grandTotal)}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${statusInfo.bg} ${statusInfo.text}`}
                        >
                          <StatusIcon className="w-3 h-3" />
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center font-medium text-xs">
                        {paymentMethod}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedOrderForReceipt(order)}
                          className="p-1.5 rounded-lg border border-border bg-surface text-coffee-700 hover:bg-coffee-50 hover:border-coffee-300 transition-colors"
                          title="Lihat & Cetak Struk"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-muted">
          <p>
            Menampilkan {orders.length} dari total {total} transaksi
          </p>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => fetchOrders(page - 1)}
              className="text-xs"
            >
              <ChevronLeft className="w-3.5 h-3.5 mr-1" />
              Sebelumnya
            </Button>
            <span className="font-semibold text-ink px-2">
              Halaman {page} dari {totalPages}
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={page >= totalPages || isLoading}
              onClick={() => fetchOrders(page + 1)}
              className="text-xs"
            >
              Berikutnya
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </div>
        </div>
      </div>

      {canDelete && target && (
        <Modal open title="Hapus transaksi?" onClose={() => { if (!deleting) setTarget(null); }}>
          <div className="space-y-4 text-sm text-ink">
            <div className="rounded-lg bg-cream p-3">
              <p className="font-mono font-semibold">{target.orderNumber}</p>
              <p>{target.cashier?.name} · {STATUS_LABELS[target.status]?.label} · {target.payment?.paymentMethod ?? "Belum dibayar"}</p>
              <p className="mt-1 text-lg font-bold">{formatRupiah(target.grandTotal)}</p>
            </div>
            <p>Transaksi akan hilang dari riwayat dan laporan. Alasan penghapusan tetap tercatat.</p>
            {target.payment?.status === "PAID" && (
              <p>Omzet akan berkurang. Stok yang terpotong akan dikembalikan dan poin yang diperoleh akan ditarik.</p>
            )}
            {(target.payment?.status === "PAID" || target.payment?.status === "PENDING") && (
              <p className="font-medium text-danger">Jika pelanggan sudah membayar, pengembalian uang dilakukan secara manual.</p>
            )}
            <label className="block font-medium">Alasan penghapusan
              <textarea className="mt-2 block w-full rounded-lg border bg-surface p-3 font-normal"
                value={reason} onChange={e => setReason(e.target.value)} rows={2} disabled={deleting}
                maxLength={300} placeholder="Contoh: Transaksi tercatat dua kali" />
            </label>
            {deleteError && <p role="alert" className="text-danger">{deleteError}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" disabled={deleting} onClick={() => setTarget(null)}>Batal</Button>
              <Button variant="danger" disabled={deleting || !reason.trim()} onClick={removeTransaction}>
                {deleting ? "Menghapus…" : "Hapus transaksi"}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Struk Modal */}
      {selectedOrderForReceipt && (
        <ReceiptModal
          order={selectedOrderForReceipt}
          storeSettings={storeSettings}
          onClose={() => setSelectedOrderForReceipt(null)}
        />
      )}
    </div>
  );
}
