"use client";

import { usePos, type ProductWithRelations } from "./PosContext";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { MenuArt } from "./MenuArt";
import { Plus, ArrowUpRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/utils";
import { ProductOptionsModal } from "./ProductOptionsModal";

export function PosCatalog() {
  const reduced = useReducedMotion();
  const { cart, categories, products, activeCategory, setActiveCategory, searchQuery, setSearchQuery, addToCart } = usePos();
  const [selectedProduct, setSelectedProduct] = useState<ProductWithRelations | null>(null);

  const filteredProducts = products.filter((p) => {
    if (activeCategory && p.categoryId !== activeCategory) return false;
    if (searchQuery && ![p.name, p.sku, p.id.slice(-6)].some(value => value?.toLowerCase().includes(searchQuery.trim().toLowerCase()))) return false;
    return true;
  });

  const handleProductClick = (product: ProductWithRelations) => {
    if (product.variants.length > 0 || product.addons.length > 0) {
      setSelectedProduct(product);
    } else {
      addToCart({
        productId: product.id,
        quantity: 1,
        addons: [],
      });
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header / Search */}
      <div className="px-4 pt-4 md:px-5 md:pt-5 shrink-0 flex items-center justify-between gap-4">
        <h2 className="font-display text-xl text-ink hidden sm:block">Katalog</h2>
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute z-10 left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <Input 
            aria-label="Cari produk" placeholder="Cari nama atau kode produk"
            className="pl-9 rounded-full bg-surface" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Categories */}
      <div className="overflow-x-auto shrink-0">
        <div className="flex p-3 gap-2 min-w-max">
          <button
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              activeCategory === null 
                ? "bg-coffee-600 text-surface" 
                : "bg-transparent text-ink-subtle hover:bg-cream"
            }`}
            onClick={() => setActiveCategory(null)}
          >
            Semua
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                activeCategory === cat.id 
                  ? "bg-coffee-600 text-surface" 
                  : "bg-transparent text-ink-subtle hover:bg-cream"
              }`}
              onClick={() => setActiveCategory(cat.id)}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid */}
      <div className="flex-1 overflow-y-auto p-3 pt-1 md:px-5 md:pb-5 bg-cream">
        {filteredProducts.length === 0 ? (
          <div className="flex h-full items-center justify-center text-ink-muted">
            Produk tidak ditemukan.
          </div>
        ) : (
          <div className="menu-grid">
            {filteredProducts.map((product, index) => {
              const options = product.variants.length > 0 || product.addons.length > 0;
              const category = categories.find(c => c.id === product.categoryId)?.name ?? "";
              const qty = cart.reduce((n, item) => item.productId === product.id ? n + item.quantity : n, 0);
              return (
                <motion.button key={product.id} type="button" className="menu-tile" data-chosen={qty > 0}
                  onClick={() => handleProductClick(product)}
                  initial={reduced ? false : { opacity: .25, y: 6 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: .2, delay: Math.min(index, 9) * .018 } }}
                  whileHover={reduced ? undefined : { y: -3, transition: { duration: .15 } }}
                  whileTap={reduced ? undefined : { scale: .98 }}>
                  <span aria-hidden="true" className="menu-art">
                    <MenuArt name={product.name} category={category} />
                    {qty > 0 && <b>{qty}×</b>}
                  </span>
                  <strong>{product.name}</strong>
                  {products.some(p => p.id !== product.id && p.name.trim().toLowerCase() === product.name.trim().toLowerCase()) &&
                    <small>Kode {product.sku || product.id.slice(-6)}</small>}
                  <span className="menu-price">
                    <span>{product.variants.length > 0 && <small className="block">Mulai dari</small>}
                      {formatRupiah(product.variants.length ? Math.min(...product.variants.map(v => v.price)) : product.price)}
                    </span>
                    <span className="menu-action">
                      {options ? <ArrowUpRight size={16}/> : <Plus size={16}/>}
                      <span className="sr-only">{options ? "Pilih opsi" : "Tambah"}</span>
                    </span>
                  </span>
                </motion.button>
              );
            })}
          </div>
        )}
      </div>

      {/* Product Options Modal */}
      {selectedProduct && (
        <ProductOptionsModal 
          product={selectedProduct} 
          onClose={() => setSelectedProduct(null)} 
        />
      )}
    </div>
  );
}
