"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { apiRequest, ApiClientError } from "@/lib/api-client";

interface AddStockModalProps {
  open: boolean;
  onClose: () => void;
  ingredientId: string;
  ingredientName: string;
  unitSymbol: string;
  onSuccess: () => void;
}

// Reuse existing reason options defined in IngredientDetailManager
const REASON_OPTIONS = [
  { value: "DAMAGED", label: "Rusak" },
  { value: "EXPIRED", label: "Kedaluwarsa" },
  { value: "WASTE", label: "Terbuang" },
  { value: "COUNTING_CORRECTION", label: "Koreksi hitung fisik" },
  { value: "SYSTEM_CORRECTION", label: "Koreksi sistem" },
];

export default function AddStockModal({
  open,
  onClose,
  ingredientId,
  ingredientName,
  unitSymbol,
  onSuccess,
}: AddStockModalProps) {
  const { showToast } = useToast();
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState(REASON_OPTIONS[0]?.value ?? "");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleAdd() {
    const qty = Number(quantity);
    if (!quantity || isNaN(qty) || qty <= 0) {
      setErrors({ quantity: "Jumlah harus lebih besar dari 0" });
      return;
    }
    setSubmitting(true);
    setErrors({});
    try {
      await apiRequest(`/api/ingredients/${ingredientId}/adjust`, {
        method: "POST",
        body: JSON.stringify({
          direction: "IN",
          quantity: qty,
          reason,
          note: note || undefined,
        }),
      });
      showToast(`Stok ${ingredientName} berhasil ditambahkan.`);
      onClose();
      onSuccess();
    } catch (err) {
      const apiErr = err as ApiClientError;
      if (apiErr.fieldErrors) {
        setErrors(
          Object.fromEntries(
            Object.entries(apiErr.fieldErrors).map(([k, v]) => [k, v[0] ?? ""])
          )
        );
      } else {
        showToast(apiErr.message, "error");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Tambah Stok">
      <div className="flex flex-col gap-4">
        <p>
          Menambah stok untuk <strong>{ingredientName}</strong> (satuan: {unitSymbol})
        </p>
        <Input
          label={`Jumlah (${unitSymbol})`}
          type="number"
          min={0}
          step="any"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          error={errors.quantity}
          disabled={submitting}
          required
        />
        <Select
          label="Alasan"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={errors.reason}
          disabled={submitting}
        >
          {REASON_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
        <Input
          label="Catatan (opsional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={submitting}
        />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button size="sm" onClick={handleAdd} disabled={submitting || Number(quantity) <= 0}>
            {submitting ? "Menyimpan..." : "Tambah Stok"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
