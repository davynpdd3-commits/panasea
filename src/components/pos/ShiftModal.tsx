"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatRupiah } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api-client";
import {
  Coins,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Lock,
  Unlock,
  DollarSign,
  TrendingUp,
} from "lucide-react";

interface OpenShiftModalProps {
  onClose: () => void;
  onSuccess: (shift: any) => void;
}

export function OpenShiftModal({ onSuccess, onClose }: OpenShiftModalProps) {
  const { showToast } = useToast();
  const [openingCashInput, setOpeningCashInput] = useState<string>("200000");
  const [openingCash, setOpeningCash] = useState<number>(200000);
  const [notes, setNotes] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const presets = [0, 100000, 200000, 300000, 500000];

  const handleInputChange = (valStr: string) => {
    const rawNumber = parseInt(valStr.replace(/\D/g, ""), 10) || 0;
    setOpeningCash(rawNumber);
    setOpeningCashInput(valStr === "" ? "" : String(rawNumber));
  };

  const handleSelectPreset = (amount: number) => {
    setOpeningCash(amount);
    setOpeningCashInput(String(amount));
  };

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await apiRequest<any>("/api/shifts", {
        method: "POST",
        body: JSON.stringify({
          openingCash,
          notes: notes.trim() || undefined,
        }),
      });

      showToast("Shift kasir berhasil dibuka. Selamat bertugas!", "success");
      onSuccess(res.shift);
    } catch (err: any) {
      showToast(err.message || "Gagal membuka shift kasir.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={true} onClose={() => { if (!isSubmitting) onClose(); }} title="Buka Shift Kasir (Opening Cash)">
      <form onSubmit={handleOpenShift} className="space-y-5">
        <div className="bg-coffee-50 border border-coffee-200 rounded-xl p-4 text-center">
          <div className="w-12 h-12 rounded-full bg-coffee-100 text-coffee-700 flex items-center justify-center mx-auto mb-2">
            <Unlock className="w-6 h-6" />
          </div>
          <h4 className="font-bold text-sm text-ink">Buka Sesi Kasir Baru</h4>
          <p className="text-xs text-ink-muted mt-1 max-w-sm mx-auto">
            Masukkan jumlah uang kas modal awal di laci kasir sebelum memulai transaksi.
          </p>
        </div>

        {/* Quick Presets */}
        <div>
          <label className="text-xs font-semibold text-ink-subtle uppercase tracking-wider block mb-2">
            Pilihan Cepat Modal Awal
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`py-2 px-1 text-center rounded-lg text-xs font-semibold border transition-all ${
                  openingCash === preset
                    ? "bg-coffee-600 text-surface border-coffee-600 shadow-sm"
                    : "bg-surface border-border text-ink hover:bg-cream"
                }`}
              >
                {preset === 0 ? "Rp 0" : formatRupiah(preset)}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Cash Input */}
        <div>
          <label className="text-xs font-semibold text-ink-subtle uppercase tracking-wider block mb-1.5">
            Modal Awal Kas Fisik (Rp)
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={openingCashInput}
            onChange={(e) => handleInputChange(e.target.value)}
            className="w-full rounded-xl border border-border bg-surface px-4 py-2.5 text-base font-semibold text-ink focus:border-coffee-500 focus:outline-none focus:ring-1 focus:ring-coffee-500"
            placeholder="0"
            required
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-ink-subtle uppercase tracking-wider block mb-1.5">
            Catatan Shift (Opsional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Shift Pagi (08:00 - 16:00)"
            className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-coffee-500 focus:outline-none focus:ring-1 focus:ring-coffee-500"
          />
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-coffee-600 hover:bg-coffee-700 text-surface font-semibold py-2.5"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Membuka Shift...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Mulai Shift & Buka Kasir
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface CloseShiftModalProps {
  shiftSummary: any;
  onClose: () => void;
  onSuccess: (closedShift: any) => void;
}

export function CloseShiftModal({ shiftSummary, onClose, onSuccess }: CloseShiftModalProps) {
  const { showToast } = useToast();
  const [closingCashInput, setClosingCashInput] = useState<string>(
    String(shiftSummary?.expectedCash || 0)
  );
  const [closingCash, setClosingCash] = useState<number>(shiftSummary?.expectedCash || 0);
  const [notes, setNotes] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const expectedCash = shiftSummary?.expectedCash || 0;
  const cashDiff = closingCash - expectedCash;
  const isMatch = cashDiff === 0;
  const isShortage = cashDiff < 0;
  const isSurplus = cashDiff > 0;

  const handleInputChange = (valStr: string) => {
    const rawNumber = parseInt(valStr.replace(/\D/g, ""), 10) || 0;
    setClosingCash(rawNumber);
    setClosingCashInput(valStr === "" ? "" : String(rawNumber));
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await apiRequest<any>(`/api/shifts/${shiftSummary.id}/close`, {
        method: "POST",
        body: JSON.stringify({
          closingCash,
          notes: notes.trim() || undefined,
        }),
      });

      showToast("Shift kasir berhasil ditutup dan direkonsiliasi.", "success");
      onSuccess(res.shift);
    } catch (err: any) {
      showToast(err.message || "Gagal menutup shift kasir.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={true} onClose={onClose} title="Tutup Shift & Rekonsiliasi Kas">
      <form onSubmit={handleCloseShift} className="space-y-5">
        {/* Shift Details Box */}
        <div className="bg-cream/80 border border-border rounded-xl p-4 space-y-2.5 text-xs">
          <div className="flex justify-between text-ink-subtle">
            <span>Kasir Bertugas:</span>
            <span className="font-semibold text-ink">{shiftSummary?.cashierName || "Kasir"}</span>
          </div>
          <div className="flex justify-between text-ink-subtle">
            <span>Waktu Buka Shift:</span>
            <span className="text-ink">
              {new Date(shiftSummary?.openedAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta",
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-border">
            <span>Modal Awal Kas:</span>
            <span className="font-medium text-ink">{formatRupiah(shiftSummary?.openingCash || 0)}</span>
          </div>
          <div className="flex justify-between text-ink-subtle">
            <span>Penjualan Tunai (Cash):</span>
            <span className="font-medium text-emerald-700">
              +{formatRupiah(shiftSummary?.cashSales || 0)}
            </span>
          </div>
          {shiftSummary?.qrisSales > 0 && (
            <div className="flex justify-between text-ink-muted">
              <span>Penjualan QRIS (Non-Tunai):</span>
              <span>{formatRupiah(shiftSummary.qrisSales)}</span>
            </div>
          )}
          <div className="flex justify-between pt-2 border-t border-border font-bold text-sm text-ink">
            <span>Total Uang Kas Sistem (Expected):</span>
            <span className="text-coffee-800">{formatRupiah(expectedCash)}</span>
          </div>
        </div>

        {/* Physical Cash Input */}
        <div>
          <label className="text-xs font-semibold text-ink-subtle uppercase tracking-wider block mb-1.5">
            Hitung Uang Fisik Aktual di Laci (Closing Cash)
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={closingCashInput}
            onChange={(e) => handleInputChange(e.target.value)}
            className="w-full rounded-xl border border-border bg-surface px-4 py-2.5 text-base font-semibold text-ink focus:border-coffee-500 focus:outline-none focus:ring-1 focus:ring-coffee-500"
            placeholder="0"
            required
          />
        </div>

        {/* Reconciliation Status Card */}
        <div
          className={`p-3.5 rounded-xl border transition-all text-xs ${
            isMatch
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : isShortage
                ? "bg-red-50 border-red-200 text-red-800"
                : "bg-blue-50 border-blue-200 text-blue-800"
          }`}
        >
          <div className="flex justify-between items-center font-bold text-sm">
            <span>
              {isMatch
                ? "Uang Kas Pas (Seimbang)"
                : isShortage
                  ? "Selisih Kurang (Shortage):"
                  : "Selisih Lebih (Surplus):"}
            </span>
            <span>
              {isMatch ? "Rp 0 (Cocok)" : formatRupiah(Math.abs(cashDiff))}
            </span>
          </div>
          {!isMatch && (
            <p className="mt-1 text-[11px] opacity-90">
              {isShortage
                ? "Uang fisik di laci lebih sedikit daripada catatan transaksi sistem."
                : "Uang fisik di laci lebih banyak daripada catatan transaksi sistem."}
            </p>
          )}
        </div>

        <div>
          <label className="text-xs font-semibold text-ink-subtle uppercase tracking-wider block mb-1.5">
            Catatan Penutupan Shift
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Keterangan kondisi kas, pergantian shift, dll."
            className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-coffee-500 focus:outline-none focus:ring-1 focus:ring-coffee-500"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-border">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Batal
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-coffee-600 hover:bg-coffee-700 text-surface font-semibold"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Menutup Shift...
              </>
            ) : (
              <>
                <Lock className="w-4 h-4 mr-1.5" />
                Tutup Shift Kasir
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
