import { simulate, resetDemo } from "@/lib/demo-sales";
import { useState } from "react";
import {
  Trash2,
  Plus,
  Minus,
  FileText,
  Clock,
  Tag,
  CreditCard,
  PauseCircle,
  AlertCircle,
  Loader2,
  User,
  UserCheck,
  Award,
  Lock,
  Unlock,
  Receipt as ReceiptIcon,
} from "lucide-react";
import { usePos } from "./PosContext";
import { formatRupiah } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { apiRequest, ApiClientError } from "@/lib/api-client";
import { Modal } from "@/components/ui/modal";
import { DiscountModal } from "./DiscountModal";
import { PaymentModal } from "./PaymentModal";
import { ReceiptModal } from "./ReceiptModal";
import { CustomerSelectModal } from "./CustomerSelectModal";
import { OpenShiftModal, CloseShiftModal } from "./ShiftModal";
import { ShiftHistoryModal } from "./ShiftHistoryModal";

interface PosCartProps {
  initialHeldOrders: any[];
  storeSettings?: any;
  initialActiveShift?: any;
}

export function PosCart({ initialHeldOrders, storeSettings, initialActiveShift }: PosCartProps) {
  const {
    cart,
    updateCartItem,
    removeCartItem,
    clearCart,
    cartSubtotal,
    discount,
    discountAmount,
    cartTotal,
    clearDiscount,
    selectedCustomer,
    setSelectedCustomer,
    getProduct,
    getVariant,
    getAddon,
    getItemPrice,
    heldOrderId,
    setHeldOrderId,
    addToCart,
    setDiscount,
  } = usePos();

  const { showToast } = useToast();
  const [trial, setTrial] = useState<ReturnType<typeof simulate> | null>(null);
  function testCart(save = false) {
    if (!cart.length || heldOrderId || isSubmitting) return;
    try {
      const rows = simulate(cart.map(item => ({
        productId: item.productId, name: getProduct(item.productId)?.name ?? "Produk",
        quantitySold: item.quantity, revenue: getItemPrice(item).linePrice * item.quantity,
      })), save);
      if (!save) return setTrial(rows);
      clearCart();
      setTrial(null);
      showToast("Tes berhasil. Lihat Laporan → Data dummy.", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Penyimpanan browser tidak tersedia.", "error");
    }
  }

  const [heldOrders, setHeldOrders] = useState<any[]>(initialHeldOrders);
  const [activeShift, setActiveShift] = useState<any | null>(initialActiveShift || null);
  const [shortage, setShortage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals state
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showConfirmCancel, setShowConfirmCancel] = useState(false);
  const [showHeldOrdersModal, setShowHeldOrdersModal] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [showOpenShiftModal, setShowOpenShiftModal] = useState(!initialActiveShift);
  const [showCloseShiftModal, setShowCloseShiftModal] = useState(false);
  const [showShiftHistoryModal, setShowShiftHistoryModal] = useState(false);
  const [currentOrderForPayment, setCurrentOrderForPayment] = useState<any | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<any | null>(null);

  const activeTicket = heldOrders.find(o => o.id === heldOrderId);
  const availableOrders = heldOrders.filter(o => o.id !== heldOrderId);

  function remember(ticket: any) {
    setHeldOrders(prev => [ticket, ...prev.filter(o => o.id !== ticket.id)]);
  }

  async function resetTicket() {
    setIsSubmitting(true);
    try {
      if (heldOrderId) {
        await apiRequest("/api/orders/" + heldOrderId, {
          method: "PATCH", body: JSON.stringify({ status: "CANCELLED", expectedUpdatedAt: activeTicket?.updatedAt }),
        });
        setHeldOrders(prev => prev.filter(o => o.id !== heldOrderId));
      }
      clearCart();
      setShowConfirmCancel(false);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal membatalkan pesanan.", "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Refresh active shift
  const refreshActiveShift = async () => {
    try {
      const res = await apiRequest<any>("/api/shifts");
      setActiveShift(res.activeShift || null);
    } catch (_) {}
  };

  // Start checkout flow: create open order on server and open payment modal
  const handleStartCheckout = async () => {
    if (!activeShift) {
      showToast("Shift kasir belum dibuka. Silakan buka shift terlebih dahulu.", "error");
      setShowOpenShiftModal(true);
      return;
    }

    if (cart.length === 0) {
      showToast("Keranjang belanja masih kosong.", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const orderPayload = {
        status: "OPEN" as const,
        existingOrderId: heldOrderId ?? undefined,
        expectedUpdatedAt: activeTicket?.updatedAt,
        customerId: selectedCustomer?.id || null,
        discountType: discount?.type,
        discountValue: discount?.value,
        discountReason: discount?.reason,
        discount: discountAmount,
        items: cart.map((item) => ({
          productId: item.productId,
          variantId: item.variantId || null,
          quantity: item.quantity,
          notes: item.notes,
          addons: item.addons.map((addonId) => ({ addonId })),
        })),
      };

      const createdOrder = await apiRequest<any>("/api/orders", {
        method: "POST",
        body: JSON.stringify(orderPayload),
      });

      remember(createdOrder);
      setHeldOrderId(createdOrder.id);
      setCurrentOrderForPayment(createdOrder);
      setShowPaymentModal(true);
    } catch (e: any) {
      if (e instanceof ApiClientError && e.code === "INSUFFICIENT_STOCK") setShortage(e.message);
      else showToast(e.message || "Gagal menyiapkan transaksi pembayaran.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Hold / Pause current order to serve another customer
  const handleHoldOrder = async () => {
    if (cart.length === 0) return;

    setIsSubmitting(true);
    try {
      const orderPayload = {
        status: "HELD" as const,
        existingOrderId: heldOrderId ?? undefined,
        expectedUpdatedAt: activeTicket?.updatedAt,
        customerId: selectedCustomer?.id || null,
        discountType: discount?.type,
        discountValue: discount?.value,
        discountReason: discount?.reason,
        discount: discountAmount,
        items: cart.map((item) => ({
          productId: item.productId,
          variantId: item.variantId || null,
          quantity: item.quantity,
          notes: item.notes,
          addons: item.addons.map((addonId) => ({ addonId })),
        })),
      };

      const created = await apiRequest<any>("/api/orders", {
        method: "POST",
        body: JSON.stringify(orderPayload),
      });

      remember(created);
      clearCart();
      showToast(`Pesanan ${created.orderNumber} berhasil disimpan ke daftar tertunda.`, "success");
    } catch (e: any) {
      showToast(e.message || "Gagal menyimpan pesanan tertunda.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Resume a held order back into the cart
  const handleResumeHeldOrder = (orderToResume: any) => {
    if (cart.length) {
      showToast("Simpan atau batalkan pesanan saat ini terlebih dahulu.", "error");
      return;
    }
    if (orderToResume.payment?.status === "PENDING" && !activeShift) {
      setShowHeldOrdersModal(false);
      setShowOpenShiftModal(true);
      return;
    }
    if (orderToResume.payment?.status === "PENDING") {
      setShowHeldOrdersModal(false);
      setCurrentOrderForPayment(orderToResume);
      setShowPaymentModal(true);
    }
    if (orderToResume.payment?.status !== "PENDING" && orderToResume.items.some((i: any) => !getProduct(i.productId) ||
        (i.variantId && !getVariant(i.productId, i.variantId)) ||
        i.addons.some((a: any) => !getAddon(a.addonId)))) {
      showToast("Ada menu yang sudah tidak tersedia. Periksa produk dan variannya.", "error");
      return;
    }
    clearCart();
    setHeldOrderId(orderToResume.id);

    if (orderToResume.customer) {
      setSelectedCustomer(orderToResume.customer);
    }

    orderToResume.items.forEach((item: any) => {
      addToCart({
        productId: item.productId,
        variantId: item.variantId || undefined,
        quantity: item.quantity,
        notes: item.notes || undefined,
        addons: (item.addons || []).map((a: any) => a.addonId || a.id),
      });
    });

    if (orderToResume.discount > 0) {
      setDiscount({
        type: "FIXED",
        value: orderToResume.discount,
        reason: orderToResume.notes?.match(/^\[Diskon: (.*?)\]/)?.[1],
      });
    }


    setShowHeldOrdersModal(false);
    showToast(`Pesanan ${orderToResume.orderNumber} dimuat ke keranjang.`, "success");
  };

  // Handle successful payment completion
  const handlePaymentSuccess = (completedOrder: any) => {
    setShowPaymentModal(false);
    setCurrentOrderForPayment(null);
    clearCart();
    setHeldOrders(prev => prev.filter(o => o.id !== completedOrder.id));
    setReceiptOrder(completedOrder);
    refreshActiveShift();
  };

  // New Transaction
  const handleNewTransaction = () => {
    setReceiptOrder(null);
    clearCart();
  };

  return (
    <div className="flex h-full min-h-[610px] flex-col relative bg-surface">
      {isSubmitting && <div className="fixed inset-0 z-[60] cursor-wait bg-black/10" aria-label="Memproses pesanan" />}
      {/* Header */}
      <div className="p-4 border-b border-border bg-surface shrink-0">
        <div className="flex flex-wrap gap-1 items-center justify-between">
          <div>
            <h2 className="font-display text-lg text-ink font-semibold">
              {heldOrderId ? "Mengubah Pesanan" : "Pesanan"}
            </h2>
            <p className="text-xs text-ink-muted">
              {cart.length > 0 ? `${cart.reduce((s, i) => s + i.quantity, 0)} item dalam keranjang` : "Keranjang kosong"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {availableOrders.length > 0 && (
              <button
                disabled={cart.length > 0} title={cart.length ? "Simpan pesanan saat ini terlebih dahulu" : "Pesanan tertunda"} onClick={() => setShowHeldOrdersModal(true)}
                className="disabled:opacity-50 text-xs text-coffee-700 bg-coffee-50 hover:bg-coffee-100 border border-coffee-200 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-medium transition-colors"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{availableOrders.length} Tertunda</span>
              </button>
            )}

            {cart.length > 0 && (
              <button
                onClick={() => setShowConfirmCancel(true)}
                className="text-xs text-warning hover:bg-red-50 px-2 py-1.5 rounded-lg transition-colors"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Shift and Member Status Bars */}
        <div className="mt-3 pt-3 border-t border-border/60 space-y-2">
          {/* Shift Status Bar */}
          <div className="flex flex-wrap gap-1 items-center justify-between bg-cream/70 px-3 py-1.5 rounded-lg border border-border/70 text-xs">
            {activeShift ? (
              <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
                <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                <span>Shift Aktif ({new Date(activeShift.openedAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })})</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-amber-700 font-medium">
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                <span>Shift Belum Dibuka</span>
              </div>
            )}

            <div className="flex items-center gap-1.5">
              {activeShift ? (
                <button
                  type="button"
                  onClick={() => setShowCloseShiftModal(true)}
                  className="text-[11px] font-semibold text-coffee-700 hover:text-coffee-900 bg-surface px-2 py-0.5 rounded border border-border transition-colors shadow-xs"
                >
                  Tutup Shift
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowOpenShiftModal(true)}
                  className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 transition-colors shadow-xs"
                >
                  Buka Shift
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowShiftHistoryModal(true)}
                className="text-[11px] text-ink-muted hover:text-ink bg-surface px-1.5 py-0.5 rounded border border-border transition-colors"
                title="Riwayat Shift"
              >
                Riwayat
              </button>
            </div>
          </div>

          {/* Member / Customer Selector Bar */}
          {selectedCustomer ? (
            <div className="flex items-center justify-between bg-coffee-50/80 px-3 py-1.5 rounded-lg border border-coffee-200 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <UserCheck className="w-3.5 h-3.5 text-coffee-700 shrink-0" />
                <div className="truncate">
                  <span className="font-semibold text-coffee-900">{selectedCustomer.name}</span>
                  <span className="text-[10px] text-coffee-600 ml-1.5">
                    ({selectedCustomer.points} Poin)
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowCustomerModal(true)}
                  className="text-[11px] font-medium text-coffee-700 hover:underline px-1"
                >
                  Ganti
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  className="text-[11px] font-medium text-warning hover:underline px-1"
                >
                  Lepas
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowCustomerModal(true)}
              className="w-full flex items-center justify-center gap-1.5 py-1 px-2.5 rounded-lg border border-dashed border-border hover:border-coffee-400 bg-surface text-ink-muted hover:text-coffee-800 text-xs transition-colors"
            >
              <User className="w-3.5 h-3.5" />
              <span>+ Pilih Member / Pelanggan</span>
            </button>
          )}
        </div>
      </div>

      {/* Cart Item List */}
      {cart.length === 0 ? (
        <div className="flex-1 flex items-center justify-center p-6 text-ink-muted text-center flex-col">
          <div className="w-16 h-16 rounded-full bg-cream border border-border/70 flex items-center justify-center mb-3">
            <FileText className="w-8 h-8 text-ink-muted/40" />
          </div>
          <p className="font-medium text-ink">Belum ada pesanan</p>
          <p className="text-xs text-ink-muted mt-1 max-w-[200px]">
            Pilih produk di Katalog untuk memulai pesanan.
          </p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.map((item) => {
            const product = getProduct(item.productId);
            const variant = item.variantId ? getVariant(item.productId, item.variantId) : null;
            const { linePrice, unitPrice, addonsPrice } = getItemPrice(item);
            const itemTotal = linePrice * item.quantity;

            return (
              <div
                key={item.id}
                className="bg-cream/80 p-3.5 rounded-xl border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.02)] transition-all hover:border-coffee-300"
              >
                <div className="flex justify-between items-start gap-2 mb-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm text-ink leading-snug truncate">
                      {product?.name || "Produk"}
                    </p>

                    {variant && (
                      <span className="inline-block mt-0.5 text-[11px] font-medium text-coffee-700 bg-coffee-100/60 px-2 py-0.5 rounded-md">
                        {variant.name} ({formatRupiah(variant.price)})
                      </span>
                    )}

                    {item.addons.length > 0 && (
                      <div className="mt-1 space-y-0.5">
                        {item.addons.map((addonId) => {
                          const addon = getAddon(addonId);
                          return (
                            <div key={addonId} className="text-xs text-ink-muted flex items-center gap-1">
                              <span>+ {addon?.name || "Addon"}</span>
                              <span className="text-[10px]">({formatRupiah(addon?.price || 0)})</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {item.notes && (
                      <p className="text-xs italic text-ink-muted/90 mt-1 bg-surface/70 px-2 py-1 rounded border border-border/50">
                        &quot;{item.notes}&quot;
                      </p>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-bold text-sm text-ink">{formatRupiah(itemTotal)}</p>
                    {item.quantity > 1 && (
                      <p className="text-[10px] text-ink-muted">@{formatRupiah(linePrice)}</p>
                    )}
                  </div>
                </div>

                {/* Quantity and Remove Toolbar */}
                <div className="flex items-center justify-between pt-2 border-t border-border/60">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Kurangi jumlah" onClick={() => {
                        if (item.quantity <= 1) {
                          if (heldOrderId && cart.length === 1) setShowConfirmCancel(true);
                          else removeCartItem(item.id);
                        } else {
                          updateCartItem(item.id, { quantity: item.quantity - 1 });
                        }
                      }}
                      className="w-10 h-10 rounded-lg bg-surface border border-border flex items-center justify-center text-ink hover:bg-cream active:scale-95 transition-all"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>

                    <span className="text-sm font-bold w-6 text-center text-ink">
                      {item.quantity}
                    </span>

                    <button
                      type="button"
                      aria-label="Tambah jumlah" onClick={() => updateCartItem(item.id, { quantity: item.quantity + 1 })}
                      className="w-10 h-10 rounded-lg bg-surface border border-border flex items-center justify-center text-ink hover:bg-cream active:scale-95 transition-all"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label="Hapus item" onClick={() => heldOrderId && cart.length === 1 ? setShowConfirmCancel(true) : removeCartItem(item.id)}
                    className="p-3 text-ink-subtle hover:text-warning hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Cart Summary & Checkout Footer */}
      <div className="bg-surface p-4 border-t border-border shrink-0 shadow-[0_-4px_16px_rgba(0,0,0,0.03)] space-y-3">
        {cart.length > 0 && cartTotal === 0 && <p role="alert" className="text-xs text-danger">Total Rp0. Periksa harga dan diskon sebelum pembayaran.</p>}
        {discount ? (
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-coffee-50 border border-coffee-200">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-coffee-700" />
              <div>
                <p className="text-xs font-semibold text-coffee-800">
                  Diskon: -{formatRupiah(discountAmount)}
                  {discount.type === "PERCENT" ? ` (${discount.value}%)` : ""}
                </p>
                {discount.reason && (
                  <p className="text-[10px] text-coffee-600 truncate max-w-[180px]">
                    {discount.reason}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowDiscountModal(true)}
                className="text-[11px] font-medium text-coffee-700 hover:underline px-1.5 py-0.5"
              >
                Ubah
              </button>
              <button
                type="button"
                onClick={clearDiscount}
                className="text-[11px] font-medium text-warning hover:underline px-1.5 py-0.5"
              >
                Hapus
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => setShowDiscountModal(true)}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-dashed border-coffee-300 bg-coffee-50/50 text-coffee-700 text-xs font-semibold hover:bg-coffee-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Tag className="w-3.5 h-3.5" />
            + Tambah Diskon / Promo
          </button>
        )}

        {/* Pricing Breakdown */}
        <div className="space-y-1.5 text-xs text-ink-subtle">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="font-medium text-ink">{formatRupiah(cartSubtotal)}</span>
          </div>

          {discount && discountAmount > 0 && (
            <div className="flex justify-between text-coffee-700 font-medium">
              <span>Potongan Diskon</span>
              <span>-{formatRupiah(discountAmount)}</span>
            </div>
          )}

          <div className="flex justify-between text-base font-bold text-ink pt-2 border-t border-border">
            <span>Total Pembayaran</span>
            <span className="text-coffee-800 text-lg">{formatRupiah(cartTotal)}</span>
          </div>
        </div>

        {!heldOrderId && cart.length > 0 && (
          <button type="button" className="w-full py-2 text-sm font-semibold text-coffee-700 underline underline-offset-4"
            disabled={isSubmitting} onClick={() => testCart()}>Tes dengan stok dummy</button>
        )}
        {/* Action Buttons */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <Button
            type="button"
            variant="secondary"
            disabled={cart.length === 0 || isSubmitting}
            onClick={handleHoldOrder}
            className="flex items-center justify-center gap-1 text-xs"
            title="Simpan pesanan untuk dilanjutkan nanti"
          >
            <PauseCircle className="w-3.5 h-3.5" />
            <span>Simpan</span>
          </Button>

          <Button
            type="button"
            disabled={cart.length === 0 || isSubmitting || cartTotal === 0}
            onClick={handleStartCheckout}
            className="col-span-2 bg-coffee-600 hover:bg-coffee-700 text-surface flex items-center justify-center gap-2 font-semibold shadow-sm"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CreditCard className="w-4 h-4" />
            )}
            <span>Bayar &bull; {formatRupiah(cartTotal)}</span>
          </Button>
        </div>
      </div>

      <Modal open={!!trial} title="Tes stok dummy" onClose={() => setTrial(null)}>
        <p className="mb-4 text-sm">100 porsi per produk di browser ini. Simulasi mengosongkan keranjang tanpa mencatat pembayaran atau mengurangi stok kedai.</p>
        {trial?.map(row => <div key={row.productId} className="flex justify-between gap-3 border-b py-3 text-sm">
          <span>{row.name} × {row.quantitySold}</span>
          <strong className="shrink-0">{row.left} → {row.left >= row.quantitySold ? row.left - row.quantitySold : "Kurang"}</strong>
        </div>)}
        <p className="my-4 text-sm">Nilai produk sebelum diskon · {formatRupiah(cartSubtotal)}</p>
        <Button className="w-full" disabled={trial?.some(row => row.left < row.quantitySold)} onClick={() => testCart(true)}>Selesaikan simulasi</Button>
        <button type="button" className="mt-3 w-full py-2 text-sm underline" onClick={() => {
          if (window.confirm("Hapus seluruh penjualan dummy dan isi ulang stok tes?")) {
            resetDemo();
            testCart();
          }
        }}>Reset stok dan laporan dummy</button>
      </Modal>

      {/* MODALS */}

      <Modal open={Boolean(shortage)} title="Stok belum cukup" onClose={() => setShortage("")}>
        <p className="whitespace-pre-line rounded-lg bg-danger-bg p-3 text-sm font-medium text-danger" role="alert">{shortage}</p>
        <p className="my-4 text-sm text-ink-muted">
          Pesanan masih di keranjang. Kurangi jumlahnya atau simpan dulu agar stok fisik dan takaran resep bisa diperiksa.
        </p>
        <Button className="w-full" onClick={() => setShortage("")}>Kembali ke keranjang</Button>
      </Modal>
      {/* Discount Modal */}
      {showDiscountModal && (
        <DiscountModal onClose={() => setShowDiscountModal(false)} />
      )}

      {/* Payment Modal */}
      {showPaymentModal && currentOrderForPayment && (
        <PaymentModal
          order={currentOrderForPayment}
          onTicketChange={remember}
          onClose={() => setShowPaymentModal(false)}
          onSuccess={handlePaymentSuccess}
        />
      )}

      {/* Receipt Modal */}
      {receiptOrder && (
        <ReceiptModal
          order={receiptOrder}
          storeSettings={storeSettings}
          onClose={() => setReceiptOrder(null)}
          onNewOrder={handleNewTransaction}
        />
      )}

      {/* Held Orders Modal */}
      {showHeldOrdersModal && (
        <Modal
          open={true}
          onClose={() => setShowHeldOrdersModal(false)}
          title="Daftar Pesanan Tertunda"
        >
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            {availableOrders.length === 0 ? (
              <div className="text-center py-8 text-ink-muted text-xs">
                Tidak ada pesanan yang sedang tertunda.
              </div>
            ) : (
              availableOrders.map((o) => (
                <div
                  key={o.id}
                  className="p-3.5 rounded-xl border border-border bg-cream/70 flex flex-col gap-2.5"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-sm text-ink">{o.orderNumber}</h4>
                      <p className="text-[11px] text-ink-muted mt-0.5">
                        {new Date(o.createdAt || o.updatedAt).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        &bull; {(o.items || []).length} item
                      </p>
                    </div>
                    <span className="font-bold text-sm text-coffee-800">
                      {formatRupiah(o.grandTotal)}
                    </span>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    className="w-full text-xs"
                    onClick={() => handleResumeHeldOrder(o)}
                  >
                    Buka & Lanjutkan Pesanan
                  </Button>
                </div>
              ))
            )}
          </div>
        </Modal>
      )}

      {/* Confirm Cancel Modal */}
      {showConfirmCancel && (
        <Modal
          open={true}
          onClose={() => setShowConfirmCancel(false)}
          title="Batalkan Seluruh Pesanan?"
        >
          <div className="space-y-4">
            <p className="text-sm text-ink-muted">
              Seluruh produk di keranjang dan diskon yang telah dipilih akan dihapus. Anda yakin
              ingin melanjutkan?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setShowConfirmCancel(false)}>
                Kembali
              </Button>
              <Button
                variant="danger"
                disabled={isSubmitting} onClick={resetTicket}
              >
                Ya, Batalkan
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Customer Select Modal */}
      {showCustomerModal && (
        <CustomerSelectModal
          onClose={() => setShowCustomerModal(false)}
          onSelect={(customer) => {
            setSelectedCustomer(customer);
            setShowCustomerModal(false);
          }}
        />
      )}

      {/* Open Shift Modal */}
        {showOpenShiftModal && (
          <OpenShiftModal
            onClose={() => setShowOpenShiftModal(false)}
            onSuccess={(shift: any) => {
              setActiveShift({ ...shift, expectedCash: shift.openingCash, cashSales: 0, qrisSales: 0 });
              setShowOpenShiftModal(false);
              refreshActiveShift();
            }}
          />
        )}

      {/* Close Shift Modal */}
        {showCloseShiftModal && activeShift && (
          <CloseShiftModal
            shiftSummary={activeShift}
            onClose={() => setShowCloseShiftModal(false)}
            onSuccess={(closedShift: any) => {
              setActiveShift(null);
              setShowCloseShiftModal(false);
            }}
          />
        )}

      {/* Shift History Modal */}
        {showShiftHistoryModal && (
          <ShiftHistoryModal onClose={() => setShowShiftHistoryModal(false)} />
        )}
    </div>
  );
}
