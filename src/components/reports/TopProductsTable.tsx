"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import type { SheetData } from "write-excel-file";
import type { TopProduct } from "@/lib/types/report-types";
import { formatRupiah } from "@/lib/utils";
import { readDemo, resetDemo } from "@/lib/demo-sales";

const labels = ["Terlaris", "Kurang laku", "Belum terjual"];
const ascending = (a: TopProduct, b: TopProduct) => a.quantitySold - b.quantitySold || a.name.localeCompare(b.name, "id");

function sample(products: TopProduct[], from: string, to: string) {
  const map = new Map(products.map(row => [row.productId, {...row, quantitySold: 0, revenue: 0}]));
  for (const sale of readDemo()) {
    if (sale.date < from || sale.date > to) continue;
    const prev = map.get(sale.productId);
    map.set(sale.productId, {
      productId: sale.productId, name: prev?.name ?? sale.name,
      quantitySold: (prev?.quantitySold ?? 0) + sale.quantitySold,
      revenue: (prev?.revenue ?? 0) + sale.revenue,
    });
  }
  return Array.from(map.values());
}

export default function TopProductsTable({products, from, to}: {products: TopProduct[]; from: string; to: string}) {
  const [tab, select] = useState(0);
  const [demo, setDemo] = useState<TopProduct[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const all = demo ?? products;
  const sold = all.filter(row => row.quantitySold > 0);
  const lists = [
    [...sold].sort((a,b) => b.quantitySold - a.quantitySold || a.name.localeCompare(b.name, "id")),
    [...sold].sort(ascending),
    all.filter(row => !row.quantitySold).sort(ascending),
  ];
  const rows = lists[tab]!;
  const period = from === to ? from : from + " – " + to;
  const source = demo ? "DUMMY" : "Lunas";
  async function download() {
    setBusy(true);
    setError("");
    try {
      const {default: write} = await import("write-excel-file");
      const sheets = lists.map((list, i): SheetData => [
        [{value: "Panasea  /  " + labels[i] + "  /  " + source, span: 4, fontWeight: "bold", height: 26, color: "#FFFFFF", backgroundColor: "#70341E"}],
        [{value: period + " WIB   ·   Nilai sebelum diskon pesanan", span: 4, height: 22}],
        ["No.", "Produk", "Terjual", "Nilai (Rp)"].map(value => ({value, fontWeight:"bold", backgroundColor:"#F5E6D9"})),
        ...list.map((row, index) => [
          {value:index+1}, {value:row.name, type:String}, {value:row.quantitySold}, {value:row.revenue, format:'#,##0'},
        ]),
      ]);
      await write(sheets, {sheets:labels, stickyRowsCount:3,
        columns:lists.map(() => [8,48,14,21].map(width => ({width}))),
        fileName: "Panasea-" + source + "-" + from + "-" + to + ".xlsx"});
    } catch {
      setError("Ekspor gagal. Periksa koneksi dan coba lagi.");
    } finally { setBusy(false); }
  }
  function switchDemo(reset = false) {
    setError("");
    try {
      if (reset) resetDemo();
      setDemo(!demo || reset ? sample(products, from, to) : null);
      select(0);
    } catch { setError("Data tes di browser tidak dapat dibuka."); }
  }

  return <section className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-subtle sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-semibold">Penjualan produk</h2>
        <p className="text-xs text-ink-muted">{period} WIB · {demo ? "Simulasi di browser ini" : "Pembayaran lunas"}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" className="py-2 underline underline-offset-4" onClick={() => switchDemo()}>{demo ? "Kembali ke data asli" : "Data dummy"}</button>
        <button type="button" disabled={busy} className="flex items-center gap-2 rounded-lg bg-coffee-700 px-3 py-2 text-white" onClick={download}>
          <Download size={16}/>{busy ? "Menyiapkan…" : "Ekspor Excel"}
        </button>
      </div>
    </div>
    {demo && <div className="mt-3 rounded-lg bg-amber-100 p-3 text-sm text-amber-950">
      <strong>DATA DUMMY</strong> · Tes lewat Keranjang → Tes dengan stok dummy. Omzet dan stok asli tetap.
      <button className="ml-2 underline" onClick={() => window.confirm("Hapus semua penjualan dummy dan isi ulang stok tes?") && switchDemo(true)}>Reset data tes</button>
    </div>}
    {error && <p role="alert" className="text-danger">{error}</p>}
    <div className="my-4 flex flex-wrap gap-1">
      {labels.map((name,i) => <button key={name} aria-pressed={tab===i} onClick={() => select(i)}
        className={"rounded-full px-3 py-2 text-xs font-semibold " + (tab === i ? "bg-coffee-700 text-white" : "bg-cream text-coffee-800")}>{name}</button>)}
    </div>
    <p className="mb-2 text-xs text-ink-muted">{["Jumlah terjual tertinggi ke terendah.","Jumlah terjual terendah ke tertinggi, mulai dari 1.","Produk aktif tanpa penjualan pada periode ini."][tab]} Nilai sebelum diskon pesanan.</p>
    <div className="max-h-96 overflow-auto" data-lenis-prevent>
      <table className="w-full text-left text-sm tabular-nums">
        <thead className="sticky top-0 bg-surface text-xs text-ink-muted"><tr>
          <th className="py-3">Produk ({rows.length})</th><th className="px-2 text-right">Terjual</th><th className="text-right">Nilai</th>
        </tr></thead>
        <tbody>{rows.map((row,i) => <tr className="border-t" key={row.productId}>
          <td className="break-words py-3 [overflow-wrap:anywhere]"><span className="mr-2 text-xs text-ink-muted">{i+1}.</span>{row.name}</td>
          <td className="px-2 text-right font-bold">{row.quantitySold}</td><td className="text-right">{formatRupiah(row.revenue)}</td>
        </tr>)}</tbody>
      </table>
      {!rows.length && <p className="py-6 text-center text-sm text-ink-muted">{tab === 2 ? "Tidak ada produk di kelompok ini." : "Belum ada penjualan pada periode ini."}</p>}
    </div>
  </section>;
}
