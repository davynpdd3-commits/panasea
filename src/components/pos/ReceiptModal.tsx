"use client";

import { useRef } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils";
import { Printer, CheckCircle2, RotateCcw } from "lucide-react";

interface ReceiptModalProps {
  order: any;
  storeSettings?: {
    name?: string | null;
    address?: string | null;
    phone?: string | null;
    receiptHeader?: string | null;
    receiptFooter?: string | null;
  } | null;
  onClose: () => void;
  onNewOrder?: () => void;
}

export function ReceiptModal({
  order,
  storeSettings,
  onClose,
  onNewOrder,
}: ReceiptModalProps) {
  const receiptRef = useRef<HTMLDivElement>(null);

  const storeName = storeSettings?.name || "PANASEA COFFEE & EATERY";
  const storeAddress = storeSettings?.address || "";
  const storePhone = storeSettings?.phone || "";
  const receiptFooter = storeSettings?.receiptFooter || "Terima Kasih Atas Kunjungan Anda!\nSilakan Datang Kembali";

  const handlePrint = () => {
    window.print();
  };

  const handleFinish = () => {
    if (onNewOrder) {
      onNewOrder();
    } else {
      onClose();
    }
  };

  const orderDate = order?.createdAt
    ? new Date(order.payment?.paidAt ?? order.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : new Date().toLocaleString("id-ID");

  const payment = order?.payment;
  const paid = payment?.status === "PAID" && order?.status === "COMPLETED";
  const paymentLabel = paid ? "LUNAS" : order?.status === "CANCELLED" ? "DIBATALKAN"
    : payment?.status === "PENDING" ? "MENUNGGU KONFIRMASI" : "BELUM DIBAYAR";
  const isCash = payment?.paymentMethod === "CASH";

  return (
    <Modal open={true} onClose={onClose} title={paid ? "Struk Pembayaran" : "Rincian Pesanan"}>
      <div className="space-y-4">
        {/* Printable Thermal Receipt Box */}
        <div
          id="panasea-thermal-receipt"
          ref={receiptRef}
          className="bg-white text-zinc-900 border border-zinc-200 rounded-lg p-5 font-mono text-xs shadow-inner max-h-[55vh] overflow-y-auto leading-relaxed select-text"
        >
          {/* Header */}
          <div className="text-center space-y-1 pb-3 border-b border-dashed border-zinc-300">
            <h3 className="font-bold text-sm tracking-wider uppercase text-zinc-900">
              {storeName}
            </h3>
            {storeAddress && <p className="text-[11px] text-zinc-600">{storeAddress}</p>}
            {storePhone && <p className="text-[11px] text-zinc-600">Telp: {storePhone}</p>}
            {storeSettings?.receiptHeader && (
              <p className="text-[11px] text-zinc-600 italic mt-1">{storeSettings.receiptHeader}</p>
            )}
          </div>

          {/* Meta Information */}
          <div className="py-2.5 border-b border-dashed border-zinc-300 space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="text-zinc-500">No. Order</span>
              <span className="font-bold text-zinc-800">{order?.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Waktu</span>
              <span className="text-zinc-700">{orderDate}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Kasir</span>
              <span className="text-zinc-700">{order?.cashier?.name || "Kasir"}</span>
            </div>
            {order?.notes && (
              <div className="flex justify-between pt-1 border-t border-dotted border-zinc-200">
                <span className="text-zinc-500">Catatan:</span>
                <span className="text-zinc-700 max-w-[180px] text-right truncate">{order.notes}</span>
              </div>
            )}
          </div>

          {/* Order Items */}
          <div className="py-2.5 border-b border-dashed border-zinc-300 space-y-2">
            {(order?.items || []).map((item: any) => {
              const productName = item.product?.name || "Item";
              const variantName = item.variant?.name;
              const addons = item.addons || [];
              const unitPrice = item.unitPrice || 0;
              const lineTotal = item.lineTotal || (unitPrice * item.quantity);

              return (
                <div key={item.id || Math.random()} className="space-y-0.5">
                  <div className="flex justify-between font-medium">
                    <span className="text-zinc-800">
                      {item.quantity}x {productName}
                    </span>
                    <span className="text-zinc-900">{formatRupiah(lineTotal)}</span>
                  </div>

                  {variantName && (
                    <div className="pl-4 text-[10px] text-zinc-500">
                      Ukuran/Varian: {variantName}
                    </div>
                  )}

                  {addons.map((a: any) => (
                    <div key={a.id || Math.random()} className="flex justify-between pl-4 text-[10px] text-zinc-500">
                      <span>+ {a.addon?.name || "Addon"}</span>
                      <span>{formatRupiah(a.price)}</span>
                    </div>
                  ))}

                  {item.notes && (
                    <div className="pl-4 text-[10px] text-zinc-400 italic">
                      &quot;{item.notes}&quot;
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Financial Summary */}
          <div className="py-2.5 border-b border-dashed border-zinc-300 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-zinc-600">Subtotal</span>
              <span className="font-medium text-zinc-800">{formatRupiah(order?.subtotal || 0)}</span>
            </div>

            {order?.discount > 0 && (
              <div className="flex justify-between text-coffee-700">
                <span>Diskon</span>
                <span>- {formatRupiah(order.discount)}</span>
              </div>
            )}

            {order?.tax > 0 && (
              <div className="flex justify-between text-zinc-600">
                <span>Pajak</span>
                <span>{formatRupiah(order.tax)}</span>
              </div>
            )}

            {order?.serviceCharge > 0 && (
              <div className="flex justify-between text-zinc-600">
                <span>Service Charge</span>
                <span>{formatRupiah(order.serviceCharge)}</span>
              </div>
            )}

            <div className="flex justify-between pt-1.5 border-t border-zinc-300 font-bold text-sm text-zinc-900">
              <span>TOTAL</span>
              <span>{formatRupiah(order?.grandTotal || 0)}</span>
            </div>
          </div>

          {/* Payment Details */}
          <div className="py-2.5 border-b border-dashed border-zinc-300 space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="text-zinc-600">Metode Bayar</span>
              <span className="font-bold text-zinc-800">
                {payment?.paymentMethod === "CASH" ? "TUNAI" : (payment?.paymentMethod || "—")}
              </span>
            </div>

            {paid && isCash && payment?.amountTendered !== null && (
              <>
                <div className="flex justify-between">
                  <span className="text-zinc-600">Uang Diterima</span>
                  <span className="text-zinc-800">{formatRupiah(payment.amountTendered || 0)}</span>
                </div>
                <div className="flex justify-between font-semibold text-zinc-900">
                  <span>Kembalian</span>
                  <span>{formatRupiah(payment.changeAmount || 0)}</span>
                </div>
              </>
            )}

            <div className="flex justify-between font-semibold">
              <span>Status</span>
              <span>{paymentLabel}</span>
            </div>
          </div>

          {/* Footer */}
          <div className="pt-3 text-center text-[10px] text-zinc-500 whitespace-pre-line leading-relaxed">
            {receiptFooter}
          </div>
        </div>

        {/* Action Buttons (Hidden when printing) */}
        <div className="flex items-center justify-between pt-2 gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={handlePrint}
            className="flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Cetak Struk
          </Button>

          <Button
            type="button"
            onClick={handleFinish}
            className="flex items-center gap-2 bg-coffee-600 hover:bg-coffee-700 text-surface"
          >
            <CheckCircle2 className="w-4 h-4" />
            Transaksi Baru
          </Button>
        </div>
      </div>
    </Modal>
  );
}
