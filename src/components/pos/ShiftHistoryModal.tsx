"use client";

import { useState, useEffect } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils";
import { apiRequest } from "@/lib/api-client";
import { Clock, CheckCircle2, AlertCircle, Loader2, ChevronLeft, ChevronRight, User } from "lucide-react";

interface ShiftHistoryModalProps {
  onClose: () => void;
}

export function ShiftHistoryModal({ onClose }: ShiftHistoryModalProps) {
  const [shifts, setShifts] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);

  const fetchHistory = async (p: number = 1) => {
    setIsLoading(true);
    try {
      const res = await apiRequest<any>(`/api/shifts?history=true&page=${p}&pageSize=10`);
      setShifts(res.items || []);
      setTotal(res.total || 0);
      setPage(res.page || 1);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory(1);
  }, []);

  const totalPages = Math.max(1, Math.ceil(total / 10));

  return (
    <Modal open={true} onClose={onClose} title="Riwayat Shift & Rekonsiliasi Kas">
      <div className="space-y-4">
        <div className="max-h-[60vh] overflow-y-auto space-y-3 pr-1">
          {isLoading ? (
            <div className="py-12 text-center text-ink-muted">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-coffee-600" />
              Memuat riwayat shift...
            </div>
          ) : shifts.length === 0 ? (
            <div className="py-8 text-center text-ink-muted text-xs">
              Belum ada riwayat shift kasir.
            </div>
          ) : (
            shifts.map((shift) => {
              const isOpen = shift.status === "OPEN";
              const cashDiff = shift.cashDiff ?? 0;
              const hasDiff = shift.closingCash !== null && cashDiff !== 0;

              return (
                <div
                  key={shift.id}
                  className="p-4 rounded-xl border border-border bg-cream/60 space-y-2.5 text-xs"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-coffee-100 text-coffee-800 font-bold flex items-center justify-center text-xs">
                        {shift.cashier?.name?.charAt(0)?.toUpperCase() || "K"}
                      </div>
                      <div>
                        <p className="font-bold text-sm text-ink">{shift.cashier?.name || "Kasir"}</p>
                        <p className="text-[11px] text-ink-muted">
                          Buka: {new Date(shift.openedAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta",
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          {shift.closedAt && (
                            <> &bull; Tutup: {new Date(shift.closedAt).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })}</>
                          )}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                        isOpen
                          ? "bg-blue-50 border-blue-200 text-blue-700"
                          : "bg-emerald-50 border-emerald-200 text-emerald-700"
                      }`}
                    >
                      {isOpen ? "Shift Aktif" : "Ditutup"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-border/80 text-ink">
                    <div>
                      <span className="text-ink-subtle text-[10px] block">Modal Awal</span>
                      <span className="font-medium">{formatRupiah(shift.openingCash)}</span>
                    </div>

                    <div>
                      <span className="text-ink-subtle text-[10px] block">Kas Fisik Akhir</span>
                      <span className="font-medium">
                        {shift.closingCash !== null ? formatRupiah(shift.closingCash) : "-"}
                      </span>
                    </div>

                    <div>
                      <span className="text-ink-subtle text-[10px] block">Selisih Kas</span>
                      <span
                        className={`font-semibold ${
                          !shift.closedAt
                            ? "text-ink"
                            : cashDiff === 0
                              ? "text-emerald-700"
                              : cashDiff < 0
                                ? "text-red-700"
                                : "text-blue-700"
                        }`}
                      >
                        {!shift.closedAt
                          ? "Sedang Berjalan"
                          : cashDiff === 0
                            ? "Pas (Rp 0)"
                            : `${cashDiff > 0 ? "+" : ""}${formatRupiah(cashDiff)}`}
                      </span>
                    </div>
                  </div>

                  {shift.notes && (
                    <p className="text-[11px] text-ink-muted italic bg-surface/80 p-2 rounded-lg border border-border/40">
                      Catatan: &quot;{shift.notes}&quot;
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between pt-2 border-t border-border text-xs text-ink-muted">
          <span>Total {total} shift tercatat</span>
          <div className="flex items-center gap-1">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => fetchHistory(page - 1)}
              className="text-xs py-1 px-2"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
            <span className="px-2 font-medium">
              {page} / {totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages || isLoading}
              onClick={() => fetchHistory(page + 1)}
              className="text-xs py-1 px-2"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
