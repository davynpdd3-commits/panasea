"use client";

import { useState, useEffect } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";
import { Search, UserCheck, UserPlus, Phone, Award, Loader2, X } from "lucide-react";

interface CustomerSelectModalProps {
  onClose: () => void;
  onSelect: (customer: any | null) => void;
}

export function CustomerSelectModal({ onClose, onSelect }: CustomerSelectModalProps) {
  const { showToast } = useToast();
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Quick Add State
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchCustomers = async (query: string = "") => {
    setIsLoading(true);
    try {
      const res = await apiRequest<any>(
        `/api/customers?status=active&pageSize=10${query ? `&search=${encodeURIComponent(query)}` : ""}`
      );
      setCustomers(res.items || []);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers(search);
  }, [search]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await apiRequest<any>("/api/customers", {
        method: "POST",
        body: JSON.stringify({
          name: newName.trim(),
          phone: newPhone.trim() || null,
        }),
      });
      showToast("Pelanggan baru berhasil didaftarkan!", "success");
      onSelect(res.customer);
      onClose();
    } catch (err: any) {
      showToast(err.message || "Gagal mendaftarkan pelanggan.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={true} onClose={onClose} title="Pilih Member / Pelanggan">
      <div className="space-y-4">
        {!showQuickAdd ? (
          <>
            {/* Search Input & Quick Add Button */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama atau no. telepon..."
                  className="pl-9 text-xs sm:text-sm bg-cream/40"
                  autoFocus
                />
              </div>

              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowQuickAdd(true)}
                className="text-xs shrink-0 bg-coffee-50 border-coffee-200 text-coffee-800 hover:bg-coffee-100"
              >
                <UserPlus className="w-3.5 h-3.5 mr-1" />
                + Member Baru
              </Button>
            </div>

            {/* Customer List */}
            <div className="max-h-64 overflow-y-auto space-y-2 border border-border rounded-xl p-2 bg-surface">
              {isLoading ? (
                <div className="py-8 text-center text-ink-muted text-xs flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-coffee-600" />
                  Mencari data pelanggan...
                </div>
              ) : customers.length === 0 ? (
                <div className="py-6 text-center text-ink-muted text-xs">
                  Tidak ditemukan pelanggan &quot;{search}&quot;. Tekan tombol &quot;+ Member Baru&quot; di atas untuk mendaftarkan.
                </div>
              ) : (
                customers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSelect(c);
                      onClose();
                    }}
                    className="w-full text-left p-3 rounded-lg border border-border/60 hover:border-coffee-400 hover:bg-coffee-50/50 transition-all flex items-center justify-between group"
                  >
                    <div>
                      <p className="font-semibold text-xs sm:text-sm text-ink group-hover:text-coffee-800">
                        {c.name}
                      </p>
                      {c.phone && (
                        <p className="text-[11px] text-ink-muted flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3" />
                          {c.phone}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 border border-amber-200 text-amber-800">
                        <Award className="w-3 h-3 text-amber-600" />
                        {c.points} Pts
                      </span>
                      <UserCheck className="w-4 h-4 text-coffee-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="flex justify-between items-center pt-2">
              <button
                type="button"
                onClick={() => {
                  onSelect(null);
                  onClose();
                }}
                className="text-xs text-ink-muted hover:text-ink hover:underline"
              >
                Tanpa Member (Tamu Umum)
              </button>

              <Button variant="secondary" onClick={onClose} size="sm">
                Batal
              </Button>
            </div>
          </>
        ) : (
          <form onSubmit={handleQuickAdd} className="space-y-4">
            <div className="bg-coffee-50 border border-coffee-200 rounded-xl p-3 text-xs text-coffee-800">
              <p className="font-semibold">Daftar Cepat Member Baru</p>
              <p className="text-[11px] text-coffee-600 mt-0.5">
                Member akan langsung dipilih pada transaksi ini dan otomatis mendapatkan poin.
              </p>
            </div>

            <Input
              label="Nama Lengkap *"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Contoh: Siti Rahma"
              required
              autoFocus
            />

            <Input
              label="Nomor Telepon / WhatsApp"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="Contoh: 08123456789"
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowQuickAdd(false)}
                disabled={isSubmitting}
              >
                Kembali
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || !newName.trim()}
                className="bg-coffee-600 hover:bg-coffee-700 text-surface"
              >
                {isSubmitting ? "Mendaftarkan..." : "Daftar & Pilih"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
