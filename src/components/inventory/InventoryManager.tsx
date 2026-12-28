"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AddStockModal from "@/components/inventory/AddStockModal";

import { InventorySummaryCards, type InventorySummary } from "@/components/inventory/InventorySummaryCards";



import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { LowStockBadge, StatusBadge } from "@/components/ui/status-badge";
import { LoadingState } from "@/components/states/LoadingState";
import { ErrorState } from "@/components/states/ErrorState";
import { EmptyState } from "@/components/states/EmptyState";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { apiRequest, ApiClientError } from "@/lib/api-client";
import { formatQuantity } from "@/lib/inventory/unit-conversion";

interface Unit {
  id: string;
  name: string;
  symbol: string;
}
interface Ingredient {
  id: string;
  name: string;
  sku: string | null;
  cost?: number | null;
  currentStock: number;
  minimumStock: number;
  isActive: boolean;
  isLow: boolean;
  unit: Unit;
}

type StatusFilter = "all" | "active" | "inactive" | "low";
interface FormState {
  name: string;
  sku: string;
  unitId: string;
  cost: string;
  minimumStock: string;
  initialStock: string;
}
const emptyForm = (defaultUnitId: string): FormState => ({
  name: "",
  sku: "",
  unitId: defaultUnitId,
  cost: "",
  minimumStock: "0",
  initialStock: "",
});

export function InventoryManager({ canManage, initialLow }: { canManage: boolean; initialLow: boolean }) {
  const { showToast } = useToast();
  const [units, setUnits] = useState<Unit[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>(initialLow ? "low" : "all");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [state, setState] = useState<
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "success"; items: Ingredient[]; total: number }
  >({ status: "loading" });

  const [modalOpen, setModalOpen] = useState(false);
  const [addStockModalOpen, setAddStockModalOpen] = useState(false);
  const [selectedIngredient, setSelectedIngredient] = useState<Ingredient | null>(null);

  function openAddStock(ingredient: Ingredient) {
    setSelectedIngredient(ingredient);
    setAddStockModalOpen(true);
  }
  const [form, setForm] = useState<FormState>(emptyForm(""));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<{ units: Unit[] }>("/api/units").then((d) => setUnits(d.units)).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const [summary, setSummary] = useState<InventorySummary>();
  const latest = React.useRef(0);
  async function load() {
    const request = ++latest.current;
    setState({ status: "loading" });
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (status !== "all") params.set("status", status);
      params.set("page", String(page));
      params.set("pageSize", String(pageSize));
      const data = await apiRequest<{ items: Ingredient[]; total: number; summary: InventorySummary }>(`/api/ingredients?${params}`);
      if (request !== latest.current) return;
      setSummary(data.summary);
      setState({ status: "success", items: data.items, total: data.total });
    } catch (err) {
      if (request !== latest.current) return;
      setState({ status: "error", message: (err as ApiClientError).message });
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, status, page]);

  function openCreate() {
    setForm(emptyForm(units[0]?.id ?? ""));
    setFieldErrors({});
    setModalOpen(true);
  }

  async function handleCreate() {
    setSubmitting(true);
    setFieldErrors({});
    try {
      await apiRequest("/api/ingredients", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          sku: form.sku,
          unitId: form.unitId,
          cost: form.cost !== "" ? Number(form.cost) : undefined,
          minimumStock: Number(form.minimumStock || 0),
          initialStock: form.initialStock === "" ? undefined : Number(form.initialStock),
        }),
      });
      showToast("Bahan baku berhasil ditambahkan.");
      setModalOpen(false);
      load();
    } catch (err) {
      const apiErr = err as ApiClientError;
      if (apiErr.fieldErrors) {
        setFieldErrors(Object.fromEntries(Object.entries(apiErr.fieldErrors).map(([k, v]) => [k, v[0] ?? ""])));
      } else {
        showToast(apiErr.message, "error");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <InventorySummaryCards summary={summary} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <Input placeholder="Cari bahan baku..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-56" />
          <Select value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(1); }} className="w-44">
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
            <option value="low">Menipis atau habis</option>
          </Select>
          <Button variant="secondary" size="sm" onClick={() => { setSearch(""); setStatus("all"); setPage(1); }} disabled={search==="" && status==="all"}>Reset</Button>
        </div>
        {canManage && (
          <Button onClick={openCreate} disabled={units.length === 0}>
            <Plus className="h-4 w-4" strokeWidth={2} /> Tambah Bahan Baku
          </Button>
        )}
      </div>

      {state.status === "loading" && <LoadingState label="Memuat inventori..." />}
      {state.status === "error" && <ErrorState title="Gagal memuat inventori" message={state.message} onRetry={load} />}
      {state.status === "success" && state.items.length === 0 && (
        <EmptyState
          title={status === "low" ? "Tidak ada bahan baku dengan stok menipis." : "Belum ada bahan baku."}
          description={status === "low" ? undefined : "Tambahkan bahan baku untuk mulai mencatat stok."}
          action={canManage && status !== "low" ? <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" strokeWidth={2} /> Tambah Bahan Baku</Button> : undefined}
        />
      )}
      {state.status === "success" && state.items.length > 0 && (
        <>
          <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm [&_td]:pr-3 [&_th]:pr-3">
            <thead>
              <tr className="border-b border-border text-ink-subtle">
                <th className="py-2 font-medium">Bahan Baku</th>
                <th className="py-2 font-medium">Stok Saat Ini</th>
                <th className="py-2 font-medium">Stok Minimum</th>
                <th className="py-2 font-medium">Biaya / Satuan</th>
                <th className="py-2 font-medium">Satuan</th>
                <th className="py-2 font-medium">Nilai Stok</th>
                <th className="py-2 font-medium">Kondisi</th>
                <th className="py-2 font-medium">Status</th>
                <th className="py-2 font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {state.items.map((ingredient) => (
                <tr key={ingredient.id} className="border-b border-border last:border-0">
                  <td className="py-2.5 text-ink">{ingredient.name}</td>
                  <td className="py-2.5 text-ink-muted">{formatQuantity(ingredient.currentStock, ingredient.unit.symbol)}</td>
                  <td className="py-2.5 text-ink-muted">{formatQuantity(ingredient.minimumStock, ingredient.unit.symbol)}</td>
                  <td className="py-2.5 text-ink-muted">
                    {ingredient.cost != null
                      ? `Rp ${ingredient.cost.toLocaleString("id-ID")} / ${ingredient.unit.symbol}`
                      : "—"}
                  </td>
                  <td className="py-2.5 text-ink-muted">{ingredient.unit.symbol}</td>
                  <td className="py-2.5 text-ink-muted">
                    {ingredient.cost != null && ingredient.currentStock != null
                      ? `Rp ${(ingredient.cost * ingredient.currentStock).toLocaleString("id-ID")}`
                      : "—"}
                  </td>
                  <td className="py-2.5"><LowStockBadge empty={ingredient.currentStock <= 0} isLow={ingredient.isLow} /></td>
                  <td className="py-2.5"><StatusBadge active={ingredient.isActive} /></td>
                  <td className="py-2.5">
                    <div className="flex items-center gap-2">
                      {canManage && (
                        <Button variant="secondary" size="sm" onClick={() => openAddStock(ingredient)}>
                          <Plus className="h-4 w-4 mr-1" strokeWidth={2} />Tambah Stok
                        </Button>
                      )}
                      <Link href={`/inventory/${ingredient.id}`} className="text-sm text-coffee-600 hover:underline">Detail</Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
          <div className="mt-3">
            <Pagination page={page} pageSize={pageSize} total={state.total} onPageChange={setPage} />
          </div>
          <AddStockModal
            open={addStockModalOpen}
            onClose={() => setAddStockModalOpen(false)}
            ingredientId={selectedIngredient?.id ?? ""}
            ingredientName={selectedIngredient?.name ?? ""}
            unitSymbol={selectedIngredient?.unit.symbol ?? ""}
            onSuccess={() => { load(); }}
          />
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Bahan Baku">
        <div className="flex flex-col gap-4">
          <Input label="Nama Bahan Baku" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={fieldErrors.name} disabled={submitting} required />
          <Select label="Satuan" value={form.unitId} onChange={(e) => setForm({ ...form, unitId: e.target.value })} error={fieldErrors.unitId} disabled={submitting}>
            {units.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.symbol})</option>)}
          </Select>
          <Input label="Biaya per Satuan (Rp, opsional)" type="number" min={0} step="any" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} error={fieldErrors.cost} disabled={submitting} placeholder="Contoh: 15000" />
          <Input label="Stok Minimum" type="number" min={0} step="any" value={form.minimumStock} onChange={(e) => setForm({ ...form, minimumStock: e.target.value })} error={fieldErrors.minimumStock} disabled={submitting} />
          <Input label="Stok Awal (opsional)" type="number" min={0} step="any" value={form.initialStock} onChange={(e) => setForm({ ...form, initialStock: e.target.value })} disabled={submitting} />
          <Input label="SKU (opsional)" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} error={fieldErrors.sku} disabled={submitting} />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)} disabled={submitting}>Batal</Button>
          <Button size="sm" onClick={handleCreate} disabled={submitting || !form.name.trim() || !form.unitId}>
            {submitting ? "Menyimpan..." : "Simpan"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
