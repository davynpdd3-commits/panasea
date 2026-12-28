import { businessDay } from "./business-day";
import type { TopProduct } from "./types/report-types";

const key = "panasea:demo:v1";
export const demoStock = 100;
type Sale = TopProduct & { date: string };

export function readDemo(): Sale[] {
  return JSON.parse(localStorage.getItem(key) || "[]");
}

export function resetDemo() {
  localStorage.removeItem(key);
}

export function simulate(items: TopProduct[], save = false) {
  const sales = readDemo();
  const grouped = new Map<string, TopProduct>();
  for (const item of items) {
    const prev = grouped.get(item.productId);
    grouped.set(item.productId, { ...item, quantitySold: item.quantitySold + (prev?.quantitySold ?? 0),
      revenue: item.revenue + (prev?.revenue ?? 0) });
  }
  const date = businessDay();
  const lines = Array.from(grouped.values()).map(item => {
    const left = sales.reduce((n, row) => row.productId === item.productId ? n - row.quantitySold : n, demoStock);
    return { ...item, date, left };
  });
  if (save) {
    if (lines.some(row => row.quantitySold > row.left)) throw Error("Stok dummy kurang. Kurangi jumlah atau reset stok dummy.");
    localStorage.setItem(key, JSON.stringify([...sales, ...lines]));
  }
  return lines;
}
