import { Badge } from "./badge";

export function StatusBadge({ active }: { active: boolean }) {
  return (
    <Badge tone={active ? "success" : "neutral"}>{active ? "Aktif" : "Nonaktif"}</Badge>
  );
}

export function LowStockBadge({ isLow, empty }: { isLow: boolean; empty: boolean }) {
  if (empty) return <Badge tone="danger">Stok Habis</Badge>;
  if (!isLow) return <Badge tone="success">Aman</Badge>;
  return <Badge tone="warning">Stok Menipis</Badge>;
}
