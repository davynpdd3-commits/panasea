"use client";

import { menu } from "@/lib/panasea-menu";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { Plus, Search, Trash2, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { LoadingState } from "@/components/states/LoadingState";
import { ErrorState } from "@/components/states/ErrorState";
import { EmptyState } from "@/components/states/EmptyState";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { apiRequest, ApiClientError } from "@/lib/api-client";
import { formatRupiah } from "@/lib/utils";

interface Category {
  id: string;
  name: string;
}

interface Product {
  sku?: string | null;
  id: string;
  name: string;
  price: number;
  isActive: boolean;
  category: { id: string; name: string };
  _count: { variants: number };
}

type StatusFilter = "all" | "active" | "inactive";

interface FormState {
  name: string;
  categoryId: string;
  description: string;
  sku: string;
  price: string;
}
const emptyForm = (defaultCategoryId: string): FormState => ({
  name: "",
  categoryId: defaultCategoryId,
  description: "",
  sku: "",
  price: "",
});

export function ProductsManager({ canManage }: { canManage: boolean }) {
  const { showToast } = useToast();

  const router = useRouter();
  const [preview, setPreview] = useState(false);
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const latest = useRef(0);
  const [refresh, setRefresh] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState<StatusFilter>("active");
  const [page, setPage] = useState(1);
  const pageSize = 30;

  const [state, setState] = useState<
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "success"; items: Product[]; total: number }
  >({ status: "loading" });

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm(""));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function reloadCategories() {
    const res = await apiRequest<{ categories: Category[] }>("/api/categories?status=active");
    setCategories(res.categories);
  }

  useEffect(() => {
    reloadCategories().catch(() => setNotice("Kategori gagal dimuat. Muat ulang halaman."));
  }, []);

  function resetFilters(term = "") {
    setRefresh(value => value + 1);
    setStatus("active");
    setSearch(term);
    setDebouncedSearch(term);
    setCategoryId("");
    setPage(1);
  }

  async function importMenu() {
    setSubmitting(true);
    try {
      const result = await apiRequest<{ added: number; updated: number; duplicates: string[] }>(
        "/api/products/panasea-menu", { method: "POST" }
      );
      setNotice(`${result.added} produk baru, ${result.updated} diperbarui.` +
        (result.duplicates.length ? " Periksa nama ganda: " + result.duplicates.join(", ") + "." : ""));
      setPreview(false);
      resetFilters();
      await reloadCategories();
      router.refresh();
    } catch (error) {
      showToast((error as Error).message, "error");
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  async function load() {
    const request = ++latest.current;
    setState({ status: "loading" });
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (categoryId) params.set("categoryId", categoryId);
      if (status !== "all") params.set("status", status);
      params.set("page", String(page));
      params.set("pageSize", String(pageSize));
      const data = await apiRequest<{ items: Product[]; total: number }>(`/api/products?${params}`);
      if (request !== latest.current) return;
      if (page > 1 && !data.items.length) { setPage(page - 1); return; }
      setState({ status: "success", items: data.items, total: data.total });
    } catch (err) {
      if (request !== latest.current) return;
      setState({ status: "error", message: (err as ApiClientError).message });
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, categoryId, status, page, refresh]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm(categoryId || categories[0]?.id || ""));
    setFieldErrors({});
    setModalOpen(true);
  }

  async function handleCreate() {
    setSubmitting(true);
    setFieldErrors({});
    try {
      await apiRequest(editing ? "/api/products/" + editing.id : "/api/products", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          name: form.name,
          categoryId: form.categoryId,
          ...(editing ? { isActive: true } : { description: form.description, sku: form.sku }),
          price: Number(form.price),
        }),
      });
      showToast(editing ? "Produk aktif kembali." : "Produk berhasil ditambahkan.");
      resetFilters(form.name.trim());
      router.refresh();
      setModalOpen(false);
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

  async function toggleActive(product: Product) {
    if (!product.isActive && !product.price) {
      setEditing(product);
      setForm({ ...emptyForm(product.category.id), name: product.name });
      setFieldErrors({});
      setModalOpen(true);
      return;
    }
    try {
      await apiRequest(`/api/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !product.isActive }),
      });
      router.refresh();
      showToast(product.isActive ? "Produk dinonaktifkan." : "Produk diaktifkan.");
      load();
    } catch (err) {
      showToast((err as ApiClientError).message, "error");
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/products/${deleteTarget.id}`, { method: "DELETE" });
      showToast("Dihapus dari kasir. Pulihkan lewat filter Nonaktif.");
      router.refresh();
      setDeleteTarget(null);
      load();
    } catch (err) {
      showToast((err as ApiClientError).message, "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      {canManage && (
        <div className="mb-4 flex flex-wrap gap-2">
          <Button onClick={openCreate} disabled={!categories.length}><Plus className="h-4 w-4" />Tambah Produk</Button>
          <Button variant="secondary" onClick={() => setPreview(true)}><BookOpen size={16} /> Menu Panasea</Button>
        </div>
      )}
      {notice && <p role="status" className="mb-4 rounded-lg bg-surface p-3 text-sm">{notice}</p>}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="product-filters">
          <Input leftElement={<Search size={16}/>} aria-label="Cari produk" placeholder="Cari produk..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-9" />
          <Select aria-label="Kategori produk" value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }} className="w-full">
            <option value="">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
          <Select aria-label="Status produk" value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(1); }} className="w-full">
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </Select>
        </div>
      </div>

      <Modal open={preview} onClose={() => !submitting && setPreview(false)} title="Menu Panasea">
        <p className="text-sm text-ink-muted">Terapkan 27 harga poster. Produk dengan nama yang cocok akan diaktifkan dan harga dasarnya diperbarui. Varian lama tetap tersedia. KopdesL Legend ditambahkan dalam keadaan nonaktif.</p>
        <div className="my-4 max-h-[46dvh] overflow-auto">
          {menu.map(group => (
            <section key={group.category}>
              <h3 className="sticky top-0 bg-cream p-2 font-semibold">{group.category}</h3>
              {group.items.map(([name, price]) => (
                <div key={name} className="flex justify-between gap-2 border-b py-2 text-sm">
                  <span>{name}</span><span className="font-medium">{price ? formatRupiah(price) : "Nonaktif"}</span>
                </div>
              ))}
            </section>
          ))}
        </div>
        <Button className="w-full" onClick={importMenu} disabled={submitting}>{submitting ? "Menyimpan…" : "Terapkan menu"}</Button>
      </Modal>

      {canManage && categories.length === 0 && state.status === "success" && (
        <p className="mb-3 text-sm text-ink-muted">
          Buat kategori terlebih dahulu di tab{" "}
          <Link href="/products/categories" className="text-coffee-600 hover:underline">Kategori</Link>{" "}
          sebelum menambah produk.
        </p>
      )}

      {state.status === "loading" && <LoadingState label="Memuat produk..." />}
      {state.status === "error" && <ErrorState title="Gagal memuat produk" message={state.message} onRetry={load} />}
      {state.status === "success" && state.items.length === 0 && (
        <EmptyState
          title="Belum ada produk."
          description="Tambahkan produk pertama untuk mulai membangun menu."
          action={canManage && categories.length > 0 ? <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" strokeWidth={2} /> Tambah Produk</Button> : undefined}
        />
      )}
      {state.status === "success" && state.items.length > 0 && (
        <>
          <ul className="product-list divide-y overflow-hidden rounded-xl border bg-surface">
            {state.items.map(product => (
              <li key={product.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 flex-1 basis-44">
                  <Link className="break-words font-semibold hover:underline" href={`/products/${product.id}`}>{product.name}</Link>
                  <p className="text-xs text-ink-muted">{product.category.name} · {product.sku || product.id.slice(-6)}{product._count.variants ? " · " + product._count.variants + " varian" : ""}</p>
                </div>
                <div className="text-sm font-semibold tabular-nums">{product.price ? formatRupiah(product.price) : "Belum ada harga"}</div>
                <div className="flex flex-wrap items-center gap-3">
                  <StatusBadge active={product.isActive} />
                  <Link href={`/products/${product.id}`} className="px-1 py-2 text-sm font-medium text-coffee-700 hover:underline">Detail</Link>
                  {canManage && (product.isActive
                    ? <Button variant="ghost" className="text-danger hover:bg-danger-bg hover:text-danger" onClick={() => setDeleteTarget(product)}><Trash2 size={16}/>Hapus</Button>
                    : <Button onClick={() => toggleActive(product)}>{product.price ? "Aktifkan" : "Isi harga"}</Button>)}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <Pagination page={page} pageSize={pageSize} total={state.total} onPageChange={setPage} />
          </div>
        </>
      )}

      <Modal open={modalOpen} onClose={() => !submitting && setModalOpen(false)} title={editing ? "Isi harga dan aktifkan" : "Tambah Produk"}>
        <div className="flex flex-col gap-4">
          <Input
            label="Nama Produk"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            error={fieldErrors.name}
            disabled={submitting}
            required
          />
          <Select
            label="Kategori"
            value={form.categoryId}
            onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
            error={fieldErrors.categoryId}
            disabled={submitting}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
          <Input
            label="Harga (Rp)"
            type="number"
            min={1}
            inputMode="numeric"
            step={1}
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            error={fieldErrors.price}
            disabled={submitting}
            required
          />
          {!editing && <details>
          <summary className="cursor-pointer text-sm text-ink-muted">SKU dan deskripsi (opsional)</summary>
          <Input
            label="SKU (opsional)"
            value={form.sku}
            onChange={(e) => setForm({ ...form, sku: e.target.value })}
            error={fieldErrors.sku}
            disabled={submitting}
          />
          <Textarea
            label="Deskripsi (opsional)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            disabled={submitting}
          />
          </details>}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)} disabled={submitting}>Batal</Button>
          <Button
            size="sm"
            onClick={handleCreate}
            disabled={submitting || !form.name.trim() || !form.categoryId || !Number.isInteger(Number(form.price)) || Number(form.price) < 1}
          >
            {submitting ? "Menyimpan..." : "Simpan"}
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus dari menu?"
        message={`"${deleteTarget?.name}" akan hilang dari kasir. Resep dan riwayat transaksi tetap tersimpan. Produk dapat dipulihkan lewat filter Nonaktif.`}
        confirmLabel="Hapus"
        destructive
        submitting={deleting}
        onConfirm={handleDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
