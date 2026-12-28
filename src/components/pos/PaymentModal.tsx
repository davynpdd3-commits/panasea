"use client";

import { StoreQr } from "./StoreQr";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api-client";
import { Banknote, QrCode, Check, X, Loader2, AlertCircle } from "lucide-react";

interface PaymentModalProps {
  order: any;
  onTicketChange: (ticket: any) => void;
  onClose: () => void;
  onSuccess: (completedOrder: any) => void;
}

export function PaymentModal({ order, onClose, onSuccess, onTicketChange }: PaymentModalProps) {
  const { showToast } = useToast();
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "QRIS">(order.payment?.status === "PENDING" ? "QRIS" : "CASH");
  const [cashTendered, setCashTendered] = useState<number>(order.grandTotal);
  const [cashInputString, setCashInputString] = useState<string>(String(order.grandTotal));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // QRIS states
  const [qrPaymentId, setQrPaymentId] = useState<string | null>(order.payment?.status === "PENDING" ? order.payment.id : null);
  const [verified, setVerified] = useState(false);

  const grandTotal = order?.grandTotal || 0;
  const subtotal = order?.subtotal || 0;
  const discount = order?.discount || 0;

  // Generate intelligent quick cash suggestion buttons
  const cashSuggestions = [
    grandTotal, // Uang Pas
    Math.ceil(grandTotal / 10000) * 10000,
    Math.ceil(grandTotal / 20000) * 20000,
    Math.ceil(grandTotal / 50000) * 50000,
    100000,
  ].filter((val, idx, arr) => val >= grandTotal && arr.indexOf(val) === idx).slice(0, 4);

  const handleCashInputChange = (valStr: string) => {
    const rawNumber = parseInt(valStr.replace(/\D/g, ""), 10) || 0;
    setCashTendered(rawNumber);
    setCashInputString(valStr === "" ? "" : String(rawNumber));
    setErrorMessage(null);
  };

  const handleSelectPreset = (amount: number) => {
    setCashTendered(amount);
    setCashInputString(String(amount));
    setErrorMessage(null);
  };

  const changeAmount = Math.max(0, cashTendered - grandTotal);
  const isInsufficient = cashTendered < grandTotal;

  // Process Cash Payment
  const handleProcessCash = async () => {
    if (isInsufficient) {
      setErrorMessage(`Uang diterima kurang dari total pembayaran (${formatRupiah(grandTotal)})`);
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await apiRequest<any>("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          orderId: order.id,
          paymentMethod: "CASH",
          amountTendered: cashTendered,
        }),
      });

      showToast("Pembayaran tunai berhasil diselesaikan.", "success");
      onSuccess(result.order ?? result);
    } catch (e: any) {
      const msg = e.message || "Gagal memproses pembayaran tunai.";
      setErrorMessage(msg);
      showToast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Initiate QRIS Payment
  const handleInitiateQris = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await apiRequest<any>("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          orderId: order.id,
          paymentMethod: "QRIS",
        }),
      });

      const paymentId = result.payment?.id ?? result.id;
      onTicketChange(result.order);
      setQrPaymentId(paymentId);
      setVerified(false);
    } catch (e: any) {
      const msg = e.message || "Gagal membuat sesi QRIS.";
      setErrorMessage(msg);
      showToast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Only the cashier can confirm receipt in the merchant app.
  const handleConfirmQris = async () => {
    if (!qrPaymentId || !verified || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const result = await apiRequest<any>(`/api/payments/${qrPaymentId}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "confirm", merchantVerified: true, verifiedAmount: grandTotal }),
      });

      showToast("Pembayaran QRIS berhasil dikonfirmasi!", "success");
      onSuccess(result.order ?? result);
    } catch (e: any) {
      const msg = e.message || "Gagal konfirmasi QRIS.";
      setErrorMessage(msg);
      showToast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Cancel QRIS Payment
  const handleCancelQris = async () => {
    if (!qrPaymentId) return;
    setIsSubmitting(true);
    try {
      const cancelled = await apiRequest<any>(`/api/payments/${qrPaymentId}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "cancel" }),
      });
      onTicketChange(cancelled.order);
      setErrorMessage(null);
      setQrPaymentId(null);
      setVerified(false);
      showToast("Sesi pembayaran QRIS dibatalkan.", "success");
    } catch (e: any) {
      showToast(e.message || "Gagal membatalkan QRIS.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const close = () => {
    if (isSubmitting) return;
    if (qrPaymentId) {
      setErrorMessage("Batalkan QRIS atau konfirmasi pembayaran sebelum menutup.");
      return;
    }
    onClose();
  };

  return (
    <Modal open={true} onClose={close} title={qrPaymentId ? "QRIS Manual" : "Pembayaran Pesanan"}>
      <div className="space-y-5">
        {/* Total Display Header */}
        {!qrPaymentId && (
          <div className="bg-coffee-50 border border-coffee-200 rounded-xl p-4 text-center">
            <p className="text-xs text-coffee-700 uppercase tracking-wider font-semibold">
              Total yang Harus Dibayar
            </p>
            <p className="text-2xl sm:text-3xl font-bold font-display text-coffee-900 mt-1">
              {formatRupiah(grandTotal)}
            </p>
            {(discount > 0 || subtotal !== grandTotal) && (
              <div className="flex justify-center items-center gap-3 text-xs text-ink-muted mt-2 pt-2 border-t border-coffee-200/60">
                <span>Subtotal: {formatRupiah(subtotal)}</span>
                {discount > 0 && <span className="text-coffee-700 font-medium">Diskon: -{formatRupiah(discount)}</span>}
              </div>
            )}
          </div>
        )}

        {/* Error Alert if any */}
        {errorMessage && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1 whitespace-pre-line">{errorMessage}</div>
          </div>
        )}

        {/* Payment Method Selector */}
        {!qrPaymentId && (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setPaymentMethod("CASH");
                setErrorMessage(null);
              }}
              className={`flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl border text-sm font-semibold transition-all ${
                paymentMethod === "CASH"
                  ? "bg-coffee-600 text-surface border-coffee-600 shadow-sm ring-2 ring-coffee-600/20"
                  : "bg-surface border-border text-ink hover:bg-cream hover:border-coffee-300"
              }`}
            >
              <Banknote className="w-5 h-5" />
              Tunai (Cash)
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setPaymentMethod("QRIS");
                setErrorMessage(null);
              }}
              className={`flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl border text-sm font-semibold transition-all ${
                paymentMethod === "QRIS"
                  ? "bg-coffee-600 text-surface border-coffee-600 shadow-sm ring-2 ring-coffee-600/20"
                  : "bg-surface border-border text-ink hover:bg-cream hover:border-coffee-300"
              }`}
            >
              <QrCode className="w-5 h-5" />
              QRIS Manual
            </button>
          </div>
        )}

        {/* CASH SECTION */}
        {paymentMethod === "CASH" && (
          <div className="space-y-4 pt-1">
            {/* Cash Shortcuts */}
            <div>
              <label className="text-xs font-semibold text-ink-subtle uppercase tracking-wider block mb-2">
                Nominal Cepat
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {cashSuggestions.map((amount, idx) => {
                  const isExact = amount === grandTotal;
                  const isSelected = cashTendered === amount;
                  return (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => handleSelectPreset(amount)}
                      className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-all ${
                        isSelected
                          ? "bg-coffee-600 text-surface border-coffee-600 shadow-sm"
                          : "bg-surface border-border text-ink hover:bg-cream hover:border-coffee-300"
                      }`}
                    >
                      {isExact ? "Uang Pas" : formatRupiah(amount)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Tendered Input */}
            <div>
              <label className="text-xs font-semibold text-ink-subtle uppercase tracking-wider block mb-1.5">
                Jumlah Uang Diterima (Rp)
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={cashInputString}
                  onChange={(e) => handleCashInputChange(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-border bg-surface px-4 py-2.5 text-base font-semibold text-ink focus:border-coffee-500 focus:outline-none focus:ring-1 focus:ring-coffee-500"
                />
              </div>
            </div>

            {/* Change / Shortage Calculation Box */}
            <div
              className={`rounded-xl p-3.5 border transition-all ${
                isInsufficient
                  ? "bg-red-50/70 border-red-200 text-red-800"
                  : "bg-emerald-50 border-emerald-200 text-emerald-900"
              }`}
            >
              <div className="flex justify-between items-center text-sm font-semibold">
                <span>{isInsufficient ? "Kekurangan Pembayaran:" : "Kembalian Pelanggan:"}</span>
                <span className="text-base font-bold">
                  {isInsufficient
                    ? formatRupiah(grandTotal - cashTendered)
                    : formatRupiah(changeAmount)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* QRIS SECTION */}
        {paymentMethod === "QRIS" && (
          <div className="space-y-4 text-center">
            {!qrPaymentId ? (
              <div className="bg-cream/60 border border-border rounded-xl p-6 flex flex-col items-center">
                <QrCode className="w-16 h-16 text-coffee-600 mb-3" />
                <h4 className="font-semibold text-sm text-ink mb-1">
                  Pembayaran Menggunakan QRIS
                </h4>
                <p className="text-xs text-ink-muted max-w-xs mb-4">
                  Gunakan kode QRIS milik toko. Konfirmasi pembayaran secara manual setelah dana diterima.
                </p>
                <Button
                  onClick={handleInitiateQris}
                  disabled={isSubmitting}
                  className="min-w-[160px]"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : null}
                  Tampilkan QRIS
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-center gap-2 text-xs font-semibold text-coffee-700 bg-coffee-50 py-1.5 px-3 rounded-full mx-auto w-fit">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Menunggu konfirmasi kasir
                </div>

                <div>
                  <p className="text-xs text-ink-muted">Pindai lalu masukkan nominal</p>
                  <p className="text-2xl font-bold tabular-nums text-ink">{formatRupiah(grandTotal)}</p>
                  <StoreQr />
                  <p className="font-semibold text-ink">kedai kopi panasea</p>
                  <p className="text-xs text-ink-muted">{order.orderNumber}</p>
                </div>
                <label className="flex cursor-pointer items-start gap-3 rounded-lg bg-cream p-3 text-left text-sm text-ink">
                  <input type="checkbox" checked={verified} disabled={isSubmitting}
                    onChange={e => setVerified(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-coffee-700" />
                  <span>Saya sudah cek di aplikasi merchant. Dana {formatRupiah(grandTotal)} untuk pesanan ini sudah masuk.</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    onClick={handleCancelQris}
                    disabled={isSubmitting}
                    className="h-auto min-h-11 px-2 text-xs"
                  >
                    <X className="w-3.5 h-3.5 mr-1" />
                    Batalkan QRIS
                  </Button>
                  <Button
                    onClick={handleConfirmQris}
                    disabled={!verified || isSubmitting}
                    className="h-auto min-h-11 px-2 text-xs bg-emerald-700 hover:bg-emerald-700 text-white"
                  >
                    <Check className="w-3.5 h-3.5 mr-1" />
                    Konfirmasi Lunas
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Modal Actions */}
        {!qrPaymentId && (
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button variant="secondary" onClick={close} disabled={isSubmitting}>
              Tutup
            </Button>

            {paymentMethod === "CASH" && (
              <Button
                onClick={handleProcessCash}
                disabled={isSubmitting || isInsufficient}
                className="min-w-[140px]"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <Check className="w-4 h-4 mr-1.5" />
                )}
                Selesaikan Bayar
              </Button>
            )}
          </div>
        )}

      </div>
    </Modal>
  );
}
