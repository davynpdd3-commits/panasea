"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  LayoutGrid, Store, ReceiptText, Coffee, Boxes, ChefHat, Users, ChartNoAxesColumn,
  ContactRound, Settings2, ChevronLeft, ChevronRight, X, Search, Moon, Sun, LogOut,
} from "lucide-react";
import { Brand } from "./Brand";
import type { SessionUser } from "@/types";

const sections = [
  { title: "Utama", items: [
    { label: "Dashboard", href: "/", icon: LayoutGrid, permission: "" },
    { label: "Kasir", href: "/pos", icon: Store, permission: "pos.access" },
    { label: "Transaksi", href: "/transactions", icon: ReceiptText, permission: "transactions.view" },
  ] },
  { title: "Kelola kedai", items: [
    { label: "Produk", href: "/products", icon: Coffee, permission: "products.view" },
    { label: "Inventori", href: "/inventory", icon: Boxes, permission: "inventory.view" },
    { label: "Resep & HPP", href: "/recipes", icon: ChefHat, permission: "recipes.view" },
    { label: "Pelanggan", href: "/customers", icon: Users, permission: "customers.view" },
    { label: "Karyawan", href: "/employees", icon: ContactRound, permission: "employees.view" },
  ] },
  { title: "Manajemen", items: [
    { label: "Laporan", href: "/reports", icon: ChartNoAxesColumn, permission: "reports.view" },
    { label: "Pengaturan", href: "/settings", icon: Settings2, permission: "settings.manage" },
  ] },
];

interface Props {
  user: SessionUser;
  mini: boolean;
  dark: boolean;
  changeTheme: () => void;
  onToggle: () => void;
  onNavigate?: () => void;
}

export function Sidebar({ user, mini, dark, changeTheme, onToggle, onNavigate }: Props) {
  const path = usePathname();
  const router = useRouter();
  const reduced = useReducedMotion();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [tip, setTip] = useState({ label: "", y: 0 });
  const [loggingOut, setLoggingOut] = useState(false);
  const [failed, setFailed] = useState(false);
  const visible = sections.map(group => ({ ...group, items: group.items.filter(item =>
    (!item.permission || user.permissions.includes(item.permission)) &&
    (item.label + " " + item.href).toLowerCase().includes(query.trim().toLowerCase())
  ) })).filter(group => group.items.length);
  function reset() {
    setQuery("");
    setTip({ label: "", y: 0 });
    onNavigate?.();
  }
  function toggle() {
    setQuery("");
    setTip({ label: "", y: 0 });
    onToggle();
  }
  function hint(label: string) {
    const show = (e: React.SyntheticEvent<HTMLElement>) => {
      const box = e.currentTarget.getBoundingClientRect();
      if (mini) setTip({ label, y: box.top + box.height / 2 });
    };
    const hide = () => setTip({ label: "", y: 0 });
    return { onFocus: show, onMouseEnter: show, onBlur: hide, onMouseLeave: hide };
  }
  async function logout() {
    setLoggingOut(true);
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (!res.ok) throw new Error();
      window.location.replace("/login");
    } catch {
      setLoggingOut(false);
      setFailed(true);
    }
  }
  return (
    <>
      <nav className="glass-nav" aria-label="Navigasi utama" data-lenis-prevent>
        <button type="button" onClick={toggle} className="rail-toggle"
          aria-expanded={!mini} aria-label={mini ? "Perluas sidebar" : "Ciutkan sidebar"}>
          {mini ? <ChevronRight /> : <ChevronLeft />}
        </button>
        {onNavigate && !mini && <button className="drawer-close" aria-label="Tutup menu navigasi" onClick={reset}><X /></button>}
        <Link href="/" onClick={reset} className="rail-brand" aria-label="Panasea Coffee">
          <Brand className="rail-mark" />
          {!mini && <span>Panasea<small>Coffee</small></span>}
        </Link>
        {mini ? (
          <button className="rail-row" {...hint("Cari halaman")} aria-label="Cari halaman" onClick={() => {
            toggle(); requestAnimationFrame(() => input.current?.focus());
          }}><Search /></button>
        ) : (
          <label className="rail-search">
            <Search /><input ref={input} aria-label="Cari halaman" placeholder="Cari halaman" value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Escape" && query) { e.preventDefault(); setQuery(""); }
                if (e.key === "Enter" && visible[0]?.items[0]) { router.push(visible[0].items[0].href); reset(); }
              }} />
            {query ? <button aria-label="Hapus pencarian" onClick={() => setQuery("")}><X /></button> : <kbd>Ctrl K</kbd>}
          </label>
        )}
        <div className="rail-links" onScroll={() => tip.label && setTip({ label: "", y: 0 })}>
          {visible.map(({ title, items }) => (
            <section key={title} aria-label={title}>
              <div className="rail-caption">{mini ? "" : title}</div>
              {items.map(({ href, icon: Icon, label }) => {
                const active = path === href || path.startsWith(href + "/");
                return (
                  <Link {...hint(label)} key={href} aria-label={label} href={href} onClick={reset}
                    aria-current={active ? "page" : undefined} className="rail-row">
                    {active && <motion.span className="rail-current" layoutId={onNavigate ? "drawer" : "rail"}
                      transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 440, damping: 39 }} />}
                    <Icon />{!mini && <span>{label}</span>}
                  </Link>
                );
              })}
            </section>
          ))}
          {!visible.length && <p className="p-3 text-sm" role="status">Halaman tidak ditemukan.</p>}
        </div>
        <button className="rail-row theme-row" role="switch" aria-checked={dark} aria-label="Mode gelap"
          {...hint(dark ? "Mode terang" : "Mode gelap")} onClick={changeTheme}>
          {dark ? <Moon /> : <Sun />}
          {!mini && <><span>Mode gelap</span><span className="rail-switch" /></>}
        </button>
        <div className="rail-user">
          {!mini && <><span className="avatar">{user.name.slice(0, 1)}</span>
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{user.name}</p>
              <p className="truncate text-xs opacity-80">{user.role === "OWNER" ? "Pemilik" : user.role === "CASHIER" ? "Kasir" : user.role}</p>
            </div></>}
          {mini ? <button className="avatar" aria-label="Buka profil dan menu keluar"
            {...hint(user.name)} onClick={toggle}>{user.name.slice(0,1)}</button> :
          <button disabled={loggingOut} className="rail-row" {...hint("Keluar")} aria-label="Keluar" onClick={logout}><LogOut /></button>}
        </div>
        {failed && <p role="alert" className="text-center text-xs">Gagal keluar. Coba lagi.</p>}
      </nav>
      {mini && tip.label && <span className="rail-tip" style={{ top: tip.y }}>{tip.label}</span>}
    </>
  );
}
