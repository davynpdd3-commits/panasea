"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils";
import { usePos, type DiscountState } from "./PosContext";
import { Percent, Tag, Check, Trash2 } from "lucide-react";

interface DiscountModalProps {
  onClose: () => void;
}

const PERCENT_PRESETS = [5, 10, 15, 20, 25, 50];
const NOMINAL_PRESETS = [2000, 5000, 10000, 15000, 20000, 50000];

export function DiscountModal({ onClose }: DiscountModalProps) {
  const { cartSubtotal, discount, setDiscount, clearDiscount } = usePos();

  const [type, setType] = useState<"PERCENT" | "FIXED">(discount?.type || "PERCENT");
  const [value, setValue] = useState<number>(discount?.value || 10);
  const [reason, setReason] = useState<string>(discount?.reason || "");
  const [customInputValue, setCustomInputValue] = useState<string>(
    discount?.value ? String(discount.value) : "10"
  );

  // Calculate live preview
  let calculatedDiscount = 0;
  if (type === "PERCENT") {
    const pct = Math.min(100, Math.max(0, value));
    calculatedDiscount = Math.min(cartSubtotal, Math.round((cartSubtotal * pct) / 100));
  } else {
    calculatedDiscount = Math.min(cartSubtotal, Math.max(0, value));
  }
  const totalAfterDiscount = Math.max(0, cartSubtotal - calculatedDiscount);

  const handleApply = () => {
    if (calculatedDiscount <= 0) {
      clearDiscount();
    } else {
      setDiscount({
        type,
        value,
        reason: reason.trim() || undefined,
      });
    }
    onClose();
  };

  const handleRemove = () => {
    clearDiscount();
    onClose();
  };

  const handleTypeChange = (newType: "PERCENT" | "FIXED") => {
    setType(newType);
    if (newType === "PERCENT") {
      const defaultVal = 10;
      setValue(defaultVal);
      setCustomInputValue(String(defaultVal));
    } else {
      const defaultVal = 5000;
      setValue(defaultVal);
      setCustomInputValue(String(defaultVal));
    }
  };

  const handleCustomChange = (valStr: string) => {
    const num = parseInt(valStr.replace(/\D/g, ""), 10) || 0;
    if (type === "PERCENT") {
      const capped = Math.min(100, num);
      setValue(capped);
      setCustomInputValue(valStr === "" ? "" : String(capped));
    } else {
      const capped = Math.min(cartSubtotal, num);
      setValue(capped);
      setCustomInputValue(valStr === "" ? "" : String(capped));
    }
  };

  return (
    <Modal open={true} onClose={onClose} title="Diskon & Promo Pesanan">
      <div className="space-y-5">
        {/* Type Toggle */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-cream rounded-lg border border-border">
          <button
            type="button"
            onClick={() => handleTypeChange("PERCENT")}
            className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-all ${
              type === "PERCENT"
                ? "bg-surface text-coffee-800 shadow-sm border border-border/80"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <Percent className="w-4 h-4" />
            Persentase (%)
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange("FIXED")}
            className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-all ${
              type === "FIXED"
                ? "bg-surface text-coffee-800 shadow-sm border border-border/80"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <Tag className="w-4 h-4" />
            Nominal Tetap (Rp)
          </button>
        </div>

        {/* Presets */}
        <div>
          <label className="text-xs font-semibold text-ink-subtle uppercase tracking-wider block mb-2">
            Pilihan Cepat
          </label>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {(type === "PERCENT" ? PERCENT_PRESETS : NOMINAL_PRESETS).map((preset) => {
              const isSelected = value === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setValue(preset);
                    setCustomInputValue(String(preset));
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all border ${
                    isSelected
                      ? "bg-coffee-600 text-surface border-coffee-600 shadow-sm"
                      : "bg-surface border-border text-ink hover:bg-cream hover:border-coffee-300"
                  }`}
                >
                  {type === "PERCENT" ? `${preset}%` : formatRupiah(preset)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Input & Reason */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-ink-subtle uppercase tracking-wider block mb-1.5">
              {type === "PERCENT" ? "Persentase Diskon (%)" : "Nominal Diskon (Rp)"}
            </label>
            <div className="relative">
              <input
                type="text"
                inputMode="numeric"
                value={customInputValue}
                onChange={(e) => handleCustomChange(e.target.value)}
                placeholder={type === "PERCENT" ? "Contoh: 10" : "Contoh: 10000"}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-coffee-500 focus:outline-none focus:ring-1 focus:ring-coffee-500"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-muted font-medium">
                {type === "PERCENT" ? "%" : "Rp"}
              </span>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-ink-subtle uppercase tracking-wider block mb-1.5">
              Alasan / Keterangan Promo
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Member VIP, Diskon Karyawan"
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-coffee-500 focus:outline-none focus:ring-1 focus:ring-coffee-500"
            />
          </div>
        </div>

        {/* Preview Summary Box */}
        <div className="bg-cream/70 rounded-xl p-4 border border-border space-y-2">
          <div className="flex justify-between text-xs text-ink-subtle">
            <span>Subtotal Pesanan:</span>
            <span className="font-medium text-ink">{formatRupiah(cartSubtotal)}</span>
          </div>
          <div className="flex justify-between text-sm text-coffee-700 font-medium">
            <span>
              Diskon {type === "PERCENT" ? `(${value}%)` : ""}:
            </span>
            <span>- {formatRupiah(calculatedDiscount)}</span>
          </div>
          <div className="flex justify-between text-base font-bold text-ink pt-2 border-t border-border">
            <span>Total Akhir:</span>
            <span className="text-coffee-800">{formatRupiah(totalAfterDiscount)}</span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-2">
          {discount ? (
            <button
              type="button"
              onClick={handleRemove}
              className="flex items-center gap-1.5 text-xs text-warning hover:underline"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus Diskon
            </button>
          ) : (
            <div />
          )}

          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Batal
            </Button>
            <Button onClick={handleApply}>
              <Check className="w-4 h-4 mr-1.5" />
              Terapkan
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
