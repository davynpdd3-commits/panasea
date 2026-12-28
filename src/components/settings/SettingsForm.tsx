"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { settingsSchema } from "@/lib/validation/settings";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Store, Receipt, Sliders, Save, Loader2, AlertCircle } from "lucide-react";

// Internal form state — all string for controlled inputs
interface FormState {
  name: string;
  address: string;
  phone: string;
  email: string;
  logoUrl: string;
  currency: string;
  taxRate: string;
  serviceCharge: string;
  receiptHeader: string;
  receiptFooter: string;
  printerName: string;
  timezone: string;
}

const defaultForm: FormState = {
  name: "",
  address: "",
  phone: "",
  email: "",
  logoUrl: "",
  currency: "IDR",
  taxRate: "0",
  serviceCharge: "0",
  receiptHeader: "",
  receiptFooter: "",
  printerName: "",
  timezone: "Asia/Jakarta",
};

/**
 * Normalize raw API response (StoreSetting from Prisma) to FormState.
 * Strips internal fields (id, createdAt, updatedAt) and converts Decimal to string.
 */
function normalizeApiToForm(data: Record<string, any>): FormState {
  return {
    name: data.name ?? "",
    address: data.address ?? "",
    phone: data.phone ?? "",
    email: data.email ?? "",
    logoUrl: data.logoUrl ?? "",
    currency: data.currency ?? "IDR",
    taxRate: data.taxRate != null ? String(Number(data.taxRate)) : "0",
    serviceCharge: data.serviceCharge != null ? String(Number(data.serviceCharge)) : "0",
    receiptHeader: data.receiptHeader ?? "",
    receiptFooter: data.receiptFooter ?? "",
    printerName: data.printerName ?? "",
    timezone: data.timezone ?? "Asia/Jakarta",
  };
}

export default function SettingsForm() {
  const { showToast } = useToast();
  const [form, setForm] = useState<FormState>(defaultForm);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Load current settings on mount
  useEffect(() => {
    async function fetchSettings() {
      try {
        const res = await fetch("/api/settings", { cache: "no-store" });
        if (!res.ok) throw new Error((await res.json().catch(() => null))?.error?.message ?? "Gagal memuat pengaturan toko.");
        const data = await res.json();
        setForm(normalizeApiToForm(data));
      } catch (err) {
        setLoadError((err as Error).message);
      } finally {
        setLoading(false);
      }
    }
    fetchSettings();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    // Clear per-field error on change
    if (fieldErrors[name]) {
      setFieldErrors((prev) => { const n = { ...prev }; delete n[name]; return n; });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setFieldErrors({});

    const payload = { ...form, currency: form.currency.trim() || "IDR" };

    const parseResult = settingsSchema.safeParse(payload);
    if (!parseResult.success) {
      const errors: Record<string, string> = {};
      for (const issue of parseResult.error.issues) {
        const field = issue.path[0] as string;
        if (field && !errors[field]) errors[field] = issue.message;
      }
      setFieldErrors(errors);
      showToast("Validasi gagal. Periksa kembali isian form.", "error");
      setSaving(false);
      return;
    }

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parseResult.data),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const fields: Record<string, string[]> = errData?.error?.details?.fieldErrors ?? {};
        const errors: Record<string, string> = {};
        for (const [field, messages] of Object.entries(fields)) {
          if (messages[0]) errors[field] = messages[0];
        }
        setFieldErrors(errors);
        showToast(errData?.error?.message ?? "Gagal menyimpan pengaturan.", "error");
        return;
      }
      const updated = await res.json();
      setForm(normalizeApiToForm(updated));
      showToast("Pengaturan toko berhasil disimpan!", "success");
    } catch (err) {
      showToast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  if (loadError) {
    return (
      <div role="alert" className="space-y-3">
        <p>{loadError}</p>
        <Button onClick={() => window.location.reload()}>Muat ulang pengaturan</Button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-ink-muted">
        <Loader2 className="w-6 h-6 animate-spin mr-2 text-coffee-600" />
        <span>Memuat pengaturan toko...</span>
      </div>
    );
  }

  return (
    <form className="max-w-4xl" onSubmit={handleSubmit}>
      <fieldset disabled={saving} className="min-w-0 space-y-8">
      {/* 1. Profil & Kontak Toko */}
      <div className="bg-surface rounded-xl border border-border p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-border text-ink">
          <Store className="w-5 h-5 text-coffee-700" />
          <h2 className="font-display font-bold text-base">Profil &amp; Informasi Toko</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Nama Toko / Outlet"
            id="name"
            name="name"
            type="text"
            placeholder="Contoh: PANASEA Coffee & Eatery"
            value={form.name}
            onChange={handleChange}
            error={fieldErrors.name}
          />
          <Input
            label="Nomor Telepon"
            id="phone"
            name="phone"
            type="text"
            placeholder="Contoh: 0812-3456-7890"
            value={form.phone}
            onChange={handleChange}
            error={fieldErrors.phone}
          />
          <Input
            label="Alamat Email (opsional)"
            id="email"
            name="email"
            type="text"
            placeholder="Contoh: contact@panasea.id"
            value={form.email}
            onChange={handleChange}
            error={fieldErrors.email}
          />
          <Input
            label="Logo Toko — URL (opsional)"
            id="logoUrl"
            name="logoUrl"
            type="text"
            placeholder="https://..."
            value={form.logoUrl}
            onChange={handleChange}
            error={fieldErrors.logoUrl}
          />
          <div className="md:col-span-2">
            <Textarea
              label="Alamat Lengkap Toko"
              id="address"
              name="address"
              rows={2}
              placeholder="Jl. Kopi Segar No. 8, Indonesia"
              value={form.address}
              onChange={handleChange}
              error={fieldErrors.address}
            />
          </div>
        </div>
      </div>

      {/* 2. Parameter Keuangan & Transaksi */}
      <div className="bg-surface rounded-xl border border-border p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-border text-ink">
          <Sliders className="w-5 h-5 text-coffee-700" />
          <h2 className="font-display font-bold text-base">Pengaturan Pajak &amp; Operasional</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <Input
            label="Mata Uang"
            id="currency"
            name="currency"
            type="text"
            value={form.currency}
            onChange={handleChange}
            error={fieldErrors.currency}
          />
          <Input
            label="Pajak PB1 / PPN (%)"
            id="taxRate"
            name="taxRate"
            type="number"
            step="any"
            min="0"
            max="100"
            value={form.taxRate}
            onChange={handleChange}
            error={fieldErrors.taxRate}
          />
          <Input
            label="Service Charge (%)"
            id="serviceCharge"
            name="serviceCharge"
            type="number"
            step="any"
            min="0"
            max="100"
            value={form.serviceCharge}
            onChange={handleChange}
            error={fieldErrors.serviceCharge}
          />
          <Input
            label="Zona Waktu"
            id="timezone"
            name="timezone"
            type="text"
            value={form.timezone}
            onChange={handleChange}
            error={fieldErrors.timezone}
          />
        </div>
      </div>

      {/* 3. Pengaturan Struk Thermal */}
      <div className="bg-surface rounded-xl border border-border p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-border text-ink">
          <Receipt className="w-5 h-5 text-coffee-700" />
          <h2 className="font-display font-bold text-base">Format Struk Kasir &amp; Printer</h2>
        </div>

        <div className="space-y-4">
          <Input
            label="Nama / Model Printer Thermal (opsional)"
            id="printerName"
            name="printerName"
            type="text"
            placeholder="Contoh: Thermal 80mm ESC/POS"
            value={form.printerName}
            onChange={handleChange}
            error={fieldErrors.printerName}
          />
          <Textarea
            label="Header Tambahan Struk (opsional)"
            id="receiptHeader"
            name="receiptHeader"
            rows={2}
            placeholder="Pesan salam pembuka di struk (opsional)"
            value={form.receiptHeader}
            onChange={handleChange}
            error={fieldErrors.receiptHeader}
          />
          <Textarea
            label="Footer / Pesan Penutup Struk (opsional)"
            id="receiptFooter"
            name="receiptFooter"
            rows={2}
            placeholder="Terima Kasih Atas Kunjungan Anda! Silakan Datang Kembali"
            value={form.receiptFooter}
            onChange={handleChange}
            error={fieldErrors.receiptFooter}
          />
        </div>
      </div>

      {/* Validation errors summary */}
      {Object.keys(fieldErrors).length > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold mb-1">Terdapat kesalahan pada form:</p>
            <ul className="list-disc list-inside space-y-0.5">
              {Object.entries(fieldErrors).map(([field, msg]) => (
                <li key={field}>{msg}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Action Button */}
      <div className="flex justify-end pt-2">
        <Button
          type="submit"
          disabled={saving}
          className="min-w-[160px] bg-coffee-600 hover:bg-coffee-700 text-surface shadow-sm"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
              Menyimpan...
            </>
          ) : (
            <>
              <Save className="w-4 h-4 mr-2" />
              Simpan Pengaturan
            </>
          )}
        </Button>
      </div>
      </fieldset>
    </form>
  );
}
