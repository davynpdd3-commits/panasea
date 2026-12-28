"use client";

import { createContext, useContext, useState, useMemo, ReactNode } from "react";
import type { Product, Category, Addon, ProductVariant, ProductAddon } from "@prisma/client";

export type ProductWithRelations = Product & {
  variants: ProductVariant[];
  addons: (ProductAddon & { addon: Addon })[];
};

export interface CartItem {
  id: string;
  productId: string;
  variantId?: string;
  quantity: number;
  notes?: string;
  addons: string[];
}

export interface DiscountState {
  type: "PERCENT" | "FIXED";
  value: number;
  reason?: string;
}

interface PosContextType {
  categories: Category[];
  products: ProductWithRelations[];
  addons: Addon[];
  
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, "id">) => void;
  updateCartItem: (id: string, updates: Partial<CartItem>) => void;
  removeCartItem: (id: string) => void;
  clearCart: () => void;
  
  activeCategory: string | null;
  setActiveCategory: (id: string | null) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  selectedCustomer: any | null;
  setSelectedCustomer: (customer: any | null) => void;
  
  cartSubtotal: number;
  discount: DiscountState | null;
  discountAmount: number;
  cartTotal: number;
  setDiscount: (discount: DiscountState | null) => void;
  clearDiscount: () => void;
  
  getProduct: (id: string) => ProductWithRelations | undefined;
  getVariant: (productId: string, variantId: string) => ProductVariant | undefined;
  getAddon: (id: string) => Addon | undefined;
  getItemPrice: (item: { productId: string; variantId?: string; addons: string[] }) => {
    unitPrice: number;
    addonsPrice: number;
    linePrice: number;
  };
  
  heldOrderId: string | null;
  setHeldOrderId: (id: string | null) => void;
}

const PosContext = createContext<PosContextType | undefined>(undefined);

export function PosProvider({
  children,
  categories,
  products,
  addons,
}: {
  children: ReactNode;
  categories: Category[];
  products: ProductWithRelations[];
  addons: Addon[];
}) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [heldOrderId, setHeldOrderId] = useState<string | null>(null);
  const [discount, setDiscountState] = useState<DiscountState | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<any | null>(null);

  const getProduct = (id: string) => products.find((p) => p.id === id);
  const getVariant = (productId: string, variantId: string) => {
    return getProduct(productId)?.variants.find((v) => v.id === variantId);
  };
  const getAddon = (id: string) => addons.find((a) => a.id === id);

  const getItemPrice = (item: { productId: string; variantId?: string; addons: string[] }) => {
    const product = getProduct(item.productId);
    let unitPrice = product?.price || 0;
    if (item.variantId) {
      const variant = getVariant(item.productId, item.variantId);
      if (variant) unitPrice = variant.price;
    }
    const addonsPrice = item.addons.reduce((sum, addonId) => {
      const addon = getAddon(addonId);
      return sum + (addon?.price || 0);
    }, 0);
    return {
      unitPrice,
      addonsPrice,
      linePrice: unitPrice + addonsPrice,
    };
  };

  const addToCart = (item: Omit<CartItem, "id">) => {
    setCart((prev) => {
      // Check if identical item exists (same product, variant, addons, notes)
      const existingIndex = prev.findIndex((i) => 
        i.productId === item.productId &&
        i.variantId === item.variantId &&
        (i.notes || "") === (item.notes || "") &&
        JSON.stringify([...i.addons].sort()) === JSON.stringify([...item.addons].sort())
      );

      if (existingIndex >= 0) {
        const newCart = [...prev];
        const current = newCart[existingIndex]!;
        newCart[existingIndex] = {
          ...current,
          quantity: current.quantity + item.quantity,
        };
        return newCart;
      }

      return [...prev, { ...item, id: Math.random().toString(36).substring(2, 11) }];
    });
  };

  const updateCartItem = (id: string, updates: Partial<CartItem>) => {
    setCart((prev) => prev.map((item) => (item.id === id ? { ...item, ...updates } : item)));
  };

  const removeCartItem = (id: string) => {
    const remaining = cart.filter((item) => item.id !== id);
    setCart(remaining);
    // A cart-level discount must never carry over to a new order.
    if (remaining.length === 0) {
      setDiscountState(null);
      setHeldOrderId(null);
      setSelectedCustomer(null);
    }
  };

  const clearDiscount = () => {
    setDiscountState(null);
  };

  const setDiscount = (newDiscount: DiscountState | null) => {
    setDiscountState(newDiscount);
  };

  const clearCart = () => {
    setCart([]);
    setHeldOrderId(null);
    setDiscountState(null);
    setSelectedCustomer(null);
  };

  const { cartSubtotal, discountAmount, cartTotal } = useMemo(() => {
    let subtotal = 0;
    for (const item of cart) {
      const { linePrice } = getItemPrice(item);
      subtotal += linePrice * item.quantity;
    }

    let calculatedDiscount = 0;
    if (discount) {
      if (discount.type === "PERCENT") {
        const pct = Math.min(100, Math.max(0, discount.value));
        calculatedDiscount = Math.min(subtotal, Math.round((subtotal * pct) / 100));
      } else if (discount.type === "FIXED") {
        calculatedDiscount = Math.min(subtotal, Math.max(0, discount.value));
      }
    }

    const total = Math.max(0, subtotal - calculatedDiscount);

    return {
      cartSubtotal: subtotal,
      discountAmount: calculatedDiscount,
      cartTotal: total,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, products, addons, discount]);

  return (
    <PosContext.Provider
      value={{
        categories,
        products,
        addons,
        cart,
        addToCart,
        updateCartItem,
        removeCartItem,
        clearCart,
        activeCategory,
        setActiveCategory,
        searchQuery,
        setSearchQuery,
        selectedCustomer,
        setSelectedCustomer,
        cartSubtotal,
        discount,
        discountAmount,
        cartTotal,
        setDiscount,
        clearDiscount,
        getProduct,
        getVariant,
        getAddon,
        getItemPrice,
        heldOrderId,
        setHeldOrderId,
      }}
    >
      {children}
    </PosContext.Provider>
  );
}

export function usePos() {
  const context = useContext(PosContext);
  if (context === undefined) {
    throw new Error("usePos must be used within a PosProvider");
  }
  return context;
}

