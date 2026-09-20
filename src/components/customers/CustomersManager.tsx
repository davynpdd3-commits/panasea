"use client";

import { useState, useEffect } from "react";
import { formatRupiah } from "@/lib/utils";
import { apiRequest } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import {
  Users,
  Search,
  Plus,
  Award,
  Phone,
  Mail,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  History,
  ShoppingBag,
} from "lucide-react";

interface CustomersManagerProps {
  canManage: boolean;
}

export function CustomersManager({ canManage }: CustomersManagerProps) {
  const { showToast } = useToast();
  const [customers, setCustomers] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isLoading, setIsLoading] = useState(false);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<any | null>(null);
  const [viewingCustomer, setViewingCustomer] = useState<any | null>(null);

  // Form State
  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchCustomers = async (p: number = page) => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(p));
      params.set("pageSize", "15");
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      if (statusFilter !== "all") params.set("status", statusFilter);

      const res = await apiRequest<any>(`/api/customers?${params.toString()}`);
      setCustomers(res.items || []);
      setTotal(res.total || 0);
      setPage(res.page || 1);
    } catch (err: any) {
      showToast(err.message || "Gagal memuat data pelanggan.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchCustomers(1);
  };

  const handleOpenAdd = () => {
    setFormName("");
    setFormPhone("");
    setFormEmail("");
    setFormNotes("");
    setShowAddModal(true);
  };

  const handleOpenEdit = (customer: any) => {
    setEditingCustomer(customer);
    setFormName(customer.name);
    setFormPhone(customer.phone || "");
    setFormEmail(customer.email || "");
    setFormNotes(customer.notes || "");
  };

  const handleViewDetails = async (customer: any) => {
    try {
      const res = await apiRequest<any>(`/api/customers/${customer.id}`);
      setViewingCustomer(res.customer);
    } catch (err: any) {
      showToast(err.message || "Gagal memuat detail pelanggan.", "error");
    }
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (editingCustomer) {
        await apiRequest(`/api/customers/${editingCustomer.id}`, {
          method: "PUT",
          body: JSON.stringify({
            name: formName,
            phone: formPhone.trim() || null,
            email: formEmail.trim() || null,
            notes: formNotes.trim() || null,
          }),
        });
        showToast("Data pelanggan berhasil diperbarui.", "success");
        setEditingCustomer(null);
      } else {
        await apiRequest("/api/customers", {
          method: "POST",
          body: JSON.stringify({
            name: formName,
            phone: formPhone.trim() || null,
            email: formEmail.trim() || null,
            notes: formNotes.trim() || null,
          }),
        });
        showToast("Pelanggan baru berhasil ditambahkan!", "success");
        setShowAddModal(false);
      }
      fetchCustomers(page);
    } catch (err: any) {
      showToast(err.message || "Gagal menyimpan data pelanggan.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (customer: any) => {
    if (!canManage) return;
    try {
      await apiRequest(`/api/customers/${customer.id}`, {
        method: "PUT",
        body: JSON.stringify({
          isActive: !customer.isActive,
        }),
      });
      showToast(
        `Pelanggan ${customer.name} berhasil ${customer.isActive ? "dinonaktifkan" : "diaktifkan"}.`,
        "success"
      );
      fetchCustomers(page);
    } catch (err: any) {
      showToast(err.message || "Gagal mengubah status pelanggan.", "error");
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / 15));

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Data Pelanggan & Membership</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Kelola database member pelanggan, akumulasi poin loyalty, dan riwayat belanja.
          </p>
        </div>

        {canManage && (
          <Button onClick={handleOpenAdd} className="bg-coffee-600 hover:bg-coffee-700 text-surface shadow-sm shrink-0">
            <Plus className="w-4 h-4 mr-1.5" />
            Tambah Pelanggan
          </Button>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-surface p-4 rounded-xl border border-border shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, no. telp, email..."
            className="pl-9 text-xs sm:text-sm bg-cream/40"
          />
        </form>

        <div className="flex items-center gap-1 p-1 bg-cream rounded-lg border border-border/70 shrink-0">
          {[
            { id: "all", label: "Semua" },
            { id: "active", label: "Aktif" },
            { id: "inactive", label: "Nonaktif" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                statusFilter === tab.id
                  ? "bg-surface text-coffee-800 shadow-sm border border-border/60"
                  : "text-ink-subtle hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-surface rounded-xl border border-border overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-cream/70 border-b border-border text-ink-subtle font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Nama Member</th>
                <th className="py-3 px-4">Kontak (HP & Email)</th>
                <th className="py-3 px-4 text-center">Poin Loyalty</th>
                <th className="py-3 px-4 text-center">Total Transaksi</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-ink-muted">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-coffee-600" />
                    Memuat data pelanggan...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-ink-muted">
                    <Users className="w-8 h-8 mx-auto mb-2 text-ink-muted/40" />
                    Belum ada data pelanggan yang sesuai.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="hover:bg-cream/30 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-ink">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-coffee-100 text-coffee-800 font-bold flex items-center justify-center text-xs">
                          {c.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-ink">{c.name}</p>
                          {c.notes && (
                            <p className="text-[11px] text-ink-muted truncate max-w-[180px]">
                              {c.notes}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-ink-muted text-xs">
                      <div className="space-y-0.5">
                        {c.phone ? (
                          <div className="flex items-center gap-1 text-ink font-medium">
                            <Phone className="w-3.5 h-3.5 text-ink-muted" />
                            <span>{c.phone}</span>
                          </div>
                        ) : (
                          <span className="text-ink-subtle italic text-[11px]">Tanpa no. telepon</span>
                        )}
                        {c.email && (
                          <div className="flex items-center gap-1 text-[11px]">
                            <Mail className="w-3.5 h-3.5 text-ink-muted" />
                            <span>{c.email}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 border border-amber-200 text-amber-800">
                        <Award className="w-3.5 h-3.5 text-amber-600" />
                        {c.points} Poin
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center font-medium text-ink">
                      {c._count?.orders ?? 0}x Kunjungan
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          c.isActive
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                            : "bg-zinc-100 border-zinc-200 text-zinc-600"
                        }`}
                      >
                        {c.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleViewDetails(c)}
                          className="p-1.5 rounded-lg border border-border bg-surface text-ink-muted hover:text-ink hover:bg-cream transition-colors"
                          title="Lihat Riwayat Poin & Belanja"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>

                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(c)}
                              className="p-1.5 rounded-lg border border-border bg-surface text-coffee-700 hover:bg-coffee-50 transition-colors"
                              title="Edit Data Pelanggan"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleActive(c)}
                              className={`p-1.5 rounded-lg border transition-colors ${
                                c.isActive
                                  ? "border-border text-ink-muted hover:text-warning hover:bg-red-50"
                                  : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                              }`}
                              title={c.isActive ? "Nonaktifkan Member" : "Aktifkan Member"}
                            >
                              {c.isActive ? (
                                <XCircle className="w-3.5 h-3.5" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-muted">
          <p>
            Menampilkan {customers.length} dari total {total} pelanggan
          </p>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => fetchCustomers(page - 1)}
              className="text-xs"
            >
              <ChevronLeft className="w-3.5 h-3.5 mr-1" />
              Sebelumnya
            </Button>
            <span className="font-semibold text-ink px-2">
              Halaman {page} dari {totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages || isLoading}
              onClick={() => fetchCustomers(page + 1)}
              className="text-xs"
            >
              Berikutnya
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </div>
        </div>
      </div>

      {/* Add / Edit Customer Modal */}
      {(showAddModal || editingCustomer) && (
        <Modal
          open={true}
          onClose={() => {
            setShowAddModal(false);
            setEditingCustomer(null);
          }}
          title={editingCustomer ? "Ubah Data Pelanggan" : "Tambah Pelanggan Baru"}
        >
          <form onSubmit={handleSaveCustomer} className="space-y-4">
            <Input
              label="Nama Lengkap Pelanggan *"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              required
            />

            <Input
              label="Nomor Telepon / WhatsApp"
              value={formPhone}
              onChange={(e) => setFormPhone(e.target.value)}
              placeholder="Contoh: 08123456789"
            />

            <Input
              label="Alamat Email"
              type="email"
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              placeholder="Contoh: budi@gmail.com"
            />

            <Textarea
              label="Catatan Khusus (Preferensi, dll.)"
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              rows={2}
              placeholder="Contoh: Menyukai kopi less sweet, alergi susu sapi"
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button
                variant="secondary"
                onClick={() => {
                  setShowAddModal(false);
                  setEditingCustomer(null);
                }}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting} className="bg-coffee-600 hover:bg-coffee-700 text-surface">
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                    Menyimpan...
                  </>
                ) : (
                  "Simpan Pelanggan"
                )}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Customer Details & Point Logs Modal */}
      {viewingCustomer && (
        <Modal
          open={true}
          onClose={() => setViewingCustomer(null)}
          title={`Detail Pelanggan — ${viewingCustomer.name}`}
        >
          <div className="space-y-5">
            {/* Overview Card */}
            <div className="grid grid-cols-2 gap-3 p-4 bg-cream/80 border border-border rounded-xl text-xs">
              <div>
                <span className="text-ink-subtle text-[11px] block">Total Poin Loyalty</span>
                <span className="text-base font-bold text-amber-800 flex items-center gap-1 mt-0.5">
                  <Award className="w-4 h-4 text-amber-600" />
                  {viewingCustomer.points} Poin
                </span>
              </div>
              <div>
                <span className="text-ink-subtle text-[11px] block">Riwayat Transaksi</span>
                <span className="text-base font-bold text-coffee-900 mt-0.5 block">
                  {viewingCustomer._count?.orders || 0} Pesanan Selesai
                </span>
              </div>
            </div>

            {/* Point History */}
            <div>
              <h4 className="text-xs font-bold text-ink uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-coffee-700" />
                Riwayat Perolehan Poin
              </h4>
              <div className="max-h-40 overflow-y-auto space-y-2 border border-border rounded-xl p-3 bg-surface text-xs">
                {(viewingCustomer.pointsLog || []).length === 0 ? (
                  <p className="text-center text-ink-muted py-4">Belum ada riwayat perolehan poin.</p>
                ) : (
                  viewingCustomer.pointsLog.map((pl: any) => (
                    <div key={pl.id} className="flex justify-between items-center py-1.5 border-b border-border/50 last:border-none">
                      <div>
                        <p className="font-semibold text-ink">{pl.note || "Transaksi POS"}</p>
                        <p className="text-[10px] text-ink-muted">
                          {new Date(pl.createdAt).toLocaleString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                      <span className={`font-bold ${pl.points >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                        {pl.points >= 0 ? `+${pl.points}` : pl.points} Pts
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recent Orders */}
            <div>
              <h4 className="text-xs font-bold text-ink uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5 text-coffee-700" />
                Transaksi Terakhir
              </h4>
              <div className="max-h-40 overflow-y-auto space-y-2 border border-border rounded-xl p-3 bg-surface text-xs">
                {(viewingCustomer.orders || []).length === 0 ? (
                  <p className="text-center text-ink-muted py-4">Belum ada transaksi pembelian.</p>
                ) : (
                  viewingCustomer.orders.map((o: any) => (
                    <div key={o.id} className="flex justify-between items-center py-1.5 border-b border-border/50 last:border-none">
                      <div>
                        <p className="font-semibold text-ink">{o.orderNumber}</p>
                        <p className="text-[10px] text-ink-muted">
                          {new Date(o.createdAt).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })} &bull; {o.items?.length || 0} item
                        </p>
                      </div>
                      <span className="font-bold text-ink">{formatRupiah(o.grandTotal)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="secondary" onClick={() => setViewingCustomer(null)}>
                Tutup
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
