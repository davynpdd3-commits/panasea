"use client";

import { useEffect, useState, useRef } from "react";
import { ChevronDown, BookOpen, Upload } from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import { notebook, type RecipeNote } from "@/lib/validation/notebook";
import { formatRupiah } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

export function RecipeNotebook({ canManage, onCopy }: {
  canManage: boolean; onCopy: (entry: RecipeNote) => void;
}) {
  const [entries, setEntries] = useState<RecipeNote[]>([]);
  const [pending, setPending] = useState<RecipeNote[]>([]);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const url = "/api/recipes/notebook";

  async function load() {
    const data = await apiRequest<{ recipes: RecipeNote[] }>(url, { cache: "no-store" });
    setEntries(data.recipes);
  }

  useEffect(() => { load().catch(() => setError("Buku resep gagal dimuat. Muat ulang untuk mencoba lagi.")); }, []);

  async function read(selected: File) {
    setError(""); setResult("");
    try {
      if (selected.size > 512000) throw new Error();
      const parsed = notebook.parse(JSON.parse(await selected.text()));
      setPending(parsed.recipes);
    } catch {
      setError("Pilih berkas JSON resep Panasea yang valid hingga 500 KB.");
    }
  }
  async function save() {
    if (saving) return;
    setSaving(true); setError("");
    try {
      const data = await apiRequest<{ added: number; skipped: number }>(url, {
        method: "POST", body: JSON.stringify({ version: 1, recipes: pending }),
      });
      setResult(data.added + " catatan baru. " + data.skipped + " sudah ada dan dilewati.");
      setPending([]); setSearch(""); setFilter("");
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally { setSaving(false); }
  }
  const shown = entries.filter(r => (!filter || r.kind === filter) &&
    [r.name, r.product, ...r.items.map(i => i.name)].some(name => name?.toLowerCase().includes(search.trim().toLowerCase())));

  return (
    <section className="mb-6 rounded-xl border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><BookOpen size={19} /> Buku resep ({entries.length})</h2>
        {canManage && <>
          <input hidden type="file" ref={file} aria-label="Berkas buku resep" accept=".json,application/json"
            onChange={e => {
              const picked = e.target.files?.[0]; e.target.value = "";
              if (picked) void read(picked);
            }} />
          <Button variant="secondary" disabled={saving} onClick={() => file.current?.click()}>
            <Upload size={16}/> Impor resep
          </Button>
        </>}
      </div>
      <p className="mt-2 text-sm text-ink-muted">Catatan tidak memotong stok. Hubungkan ke bahan inventori untuk membuat resep per porsi.</p>
      {result && <p role="status" className="mt-3 text-sm text-success">{result}</p>}
      {error && !pending.length && <p role="alert" className="mt-3 text-danger">{error}</p>}
      {entries.length > 0 && <>
        <div className="my-4 flex flex-wrap gap-2">
          <input aria-label="Cari di buku resep" className="min-w-0 flex-1 rounded border bg-cream px-3 py-2 text-sm"
            placeholder="Cari nama atau bahan" value={search} onChange={e => setSearch(e.target.value)} />
          <select aria-label="Jenis catatan" className="rounded border bg-surface px-2 py-2 text-sm" value={filter}
            onChange={e => setFilter(e.target.value)}>
            <option value="">Semua</option>
            {["Minuman","Persiapan","Catatan HPP"].map(kind => <option key={kind}>{kind}</option>)}
          </select>
        </div>
        {!shown.length && <p className="text-sm">Tidak ada catatan yang cocok.</p>}
        {shown.map(r => {
          const sum = r.items.reduce((n,i) => n + (i.cost ?? 0), 0);
          return (
            <details key={r.kind + r.name} className="group border-t">
              <summary className="flex cursor-pointer items-center gap-2 py-3">
                <span className="min-w-0 flex-1 break-words text-sm font-semibold">{r.name}</span>
                <span className="text-xs text-ink-muted">{r.kind}</span>
                <ChevronDown size={15} className="shrink-0 group-open:rotate-180"/>
              </summary>
              <div className="mb-3 space-y-2 rounded-lg bg-cream p-3 text-sm">
                {r.items.map((i,index) => (
                  <div key={index} className="flex justify-between gap-3">
                    <span className="min-w-0 break-words">{i.name}</span>
                    <span className="shrink-0 text-right tabular-nums">
                      {i.qty != null ? i.qty.toLocaleString("id-ID") + " " + i.unit : i.cost == null ? "Belum diisi" : ""}
                      {i.cost != null && <span className="block">{formatRupiah(i.cost)}</span>}
                    </span>
                  </div>
                ))}
                {r.hpp != null && <div className="border-t pt-2">
                  <b>HPP tertulis {formatRupiah(r.hpp)}</b>
                  {r.price != null && <p>Harga jual {formatRupiah(r.price)}</p>}
                  {sum !== r.hpp && <p className="text-danger">Jumlah rincian {formatRupiah(sum)} · selisih {formatRupiah(Math.abs(sum-r.hpp))}</p>}
                </div>}
                {r.notes && <p className="border-t pt-2 text-sm text-ink-muted">{r.notes}</p>}
                {canManage && r.kind === "Minuman" && <Button size="sm" onClick={() => onCopy(r)}>Hubungkan ke produk</Button>}
              </div>
            </details>
          );
        })}
      </>}
      <Modal open={pending.length > 0} title="Impor buku resep" onClose={() => !saving && setPending([])}>
        <p className="text-sm">{pending.length} catatan akan ditambahkan. Nama yang sudah ada dalam kelompok yang sama dilewati. Harga jual, stok dan resep aktif tidak berubah.</p>
        <ul className="my-4 max-h-[43dvh] divide-y overflow-auto">
          {pending.map((r,i) => <li key={i} className="py-2 text-sm">{r.name} · {r.kind}</li>)}
        </ul>
        {error && <p role="alert" className="mb-3 text-danger">{error}</p>}
        <Button className="w-full" onClick={save} disabled={saving}>{saving ? "Menyimpan…" : "Simpan ke buku resep"}</Button>
      </Modal>
    </section>
  );
}
