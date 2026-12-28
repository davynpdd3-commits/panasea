"use client";

import { useState } from "react";
import { formatRupiah } from "@/lib/utils";
import { PosProvider, usePos, type ProductWithRelations } from "./PosContext";
import { PosCatalog } from "./PosCatalog";
import { PosCart } from "./PosCart";
import type { Category, Addon } from "@prisma/client";

interface PosLayoutProps {
  categories: Category[];
  products: ProductWithRelations[];
  addons: Addon[];
  initialHeldOrders: any[];
  storeSettings?: any;
  initialActiveShift?: any;
}

export function PosLayout({
  categories,
  products,
  addons,
  initialHeldOrders,
  storeSettings,
  initialActiveShift,
}: PosLayoutProps) {
  return (
    <PosProvider categories={categories} products={products} addons={addons}>
      <Workspace initialHeldOrders={initialHeldOrders} storeSettings={storeSettings} initialActiveShift={initialActiveShift} />
    </PosProvider>
  );
}

function Workspace(props: Pick<PosLayoutProps, "initialHeldOrders" | "storeSettings" | "initialActiveShift">) {
  const { cart, cartTotal } = usePos();
  const [showCart, setShowCart] = useState(false);
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const tab = (active: boolean) => "min-h-11 rounded-lg px-3 text-sm font-semibold " +
    (active ? "bg-coffee-600 text-surface" : "bg-cream text-coffee-700");

  return (
    <div className="flex h-full min-h-0 flex-col bg-cream">
      <div className="flex gap-2 border-b bg-surface p-2 lg:hidden">
        <button type="button" className={tab(!showCart)} aria-pressed={!showCart} onClick={() => setShowCart(false)}>
          Katalog
        </button>
        <button type="button" className={tab(showCart) + " flex-1"} aria-pressed={showCart} onClick={() => setShowCart(true)}>
          Keranjang ({count}) · {formatRupiah(cartTotal)}
        </button>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className={`min-w-0 flex-1 border-r lg:block ${showCart ? "hidden" : "block"}`}>
          <PosCatalog />
        </div>
        <div className={`w-full shrink-0 overflow-y-auto bg-surface lg:block lg:w-[340px] xl:w-[380px] ${showCart ? "block" : "hidden"}`}>
          <PosCart {...props} />
        </div>
      </div>
    </div>
  );
}
