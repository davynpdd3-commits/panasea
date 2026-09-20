"use client";

// Replace missing Card components with simple divs
const Card = ({children, className}: {children: React.ReactNode; className?: string}) => (
  <div className={"rounded-lg border p-4 " + (className || "")}>{children}</div>
);
const CardHeader = ({children, className}: {children: React.ReactNode; className?: string}) => (
  <div className={"flex items-center justify-between " + (className || "")}>{children}</div>
);
const CardTitle = ({children, className}: {children: React.ReactNode; className?: string}) => (
  <h3 className={"text-sm font-medium " + (className || "")}>{children}</h3>
);
const CardContent = ({children, className}: {children: React.ReactNode; className?: string}) => (
  <div className={className}>{children}</div>
);
import { Warehouse } from "lucide-react";

interface Ingredient {
  id: string;
  name: string;
  currentStock: number;
  minimumStock: number;
  unit: { symbol: string };
  isLow: boolean;
  isActive: boolean;
}

interface Props {
  items: Ingredient[];
}

export function InventorySummaryCards({ items }: Props) {
  const total = items.length;
  const safe = items.filter((i) => i.currentStock > i.minimumStock && i.isActive).length;
  const low = items.filter((i) => i.isLow && i.isActive).length;
  const empty = items.filter((i) => i.currentStock === 0 && i.isActive).length;

  const cards = [
    { title: "Total Bahan", value: total, icon: Warehouse },
    { title: "Stok Aman", value: safe, icon: Warehouse },
    { title: "Stok Menipis", value: low, icon: Warehouse },
    { title: "Stok Habis", value: empty, icon: Warehouse },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
      {cards.map((c) => (
        <Card key={c.title} className="bg-terracotta-100 border-terracotta-200">
          <CardHeader className="flex flex-row items-center justify-between p-4">
            <CardTitle className="text-sm font-medium text-terracotta-900">{c.title}</CardTitle>
            <c.icon className="h-5 w-5 text-terracotta-600" />
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="text-2xl font-bold text-terracotta-950">{c.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
