"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { MotionConfig } from "motion/react";
import Lenis from "lenis";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import type { SessionUser } from "@/types";

export function AppShell({ children, user }: { children: ReactNode; user: SessionUser }) {
  const pathname = usePathname();
  const pos = pathname === "/pos";
  const [mini, setMini] = useState(false);
  const [mobileMini, setMobileMini] = useState(false);
  const [dark, setDark] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    try {
      const value = localStorage.getItem("panasea.nav");
      setMini(value ? value === "mini" : window.innerWidth < 1060);
    } catch {}
  }, []);

  useEffect(() => {
    drawer.current?.close();
    if (pos) return;
    const media = matchMedia("(prefers-reduced-motion: no-preference) and (pointer: fine)");
    let scroll: Lenis | undefined;
    const update = () => {
      scroll?.destroy();
      scroll = media.matches ? new Lenis({
        autoRaf: true, lerp: .14, allowNestedScroll: true,
        prevent: el => el.hasAttribute("data-lenis-prevent") || el.getAttribute("role") === "dialog",
      }) : undefined;
    };
    update();
    media.addEventListener("change", update);
    return () => { media.removeEventListener("change", update); scroll?.destroy(); };
  }, [pathname, pos]);

  useEffect(() => {
    const desktop = matchMedia("(min-width: 768px)");
    const close = () => drawer.current?.close();
    function shortcut(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "k" || document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      if (desktop.matches) setMini(false);
      else { setMobileMini(false); if (!drawer.current?.open) drawer.current?.showModal(); }
      requestAnimationFrame(() => document.querySelector<HTMLInputElement>(
        desktop.matches ? ".rail-desktop input" : ".nav-drawer input"
      )?.focus());
    }
    desktop.addEventListener("change", close);
    window.addEventListener("keydown", shortcut);
    return () => { desktop.removeEventListener("change", close); window.removeEventListener("keydown", shortcut); };
  }, []);

  function toggle() {
    setMini(!mini);
    try { localStorage.setItem("panasea.nav", mini ? "wide" : "mini"); } catch {}
  }
  function changeTheme() {
    document.documentElement.classList.toggle("dark", !dark);
    setDark(!dark);
    try { localStorage.setItem("panasea.theme", dark ? "light" : "dark"); } catch {}
  }
  const common = { user, dark, changeTheme };
  const closeDrawer = () => drawer.current?.close();
  return (
    <MotionConfig reducedMotion="user">
      <div className="workspace">
        <div className="rail-desktop" data-mini={mini}>
          <Sidebar {...common} mini={mini} onToggle={toggle} />
        </div>
        <dialog className="nav-drawer" data-mini={mobileMini} aria-label="Menu Panasea" ref={drawer}
          onClick={e => { if (e.target === drawer.current) closeDrawer(); }}>
          <Sidebar {...common} mini={mobileMini} onToggle={() => setMobileMini(!mobileMini)} onNavigate={closeDrawer} />
        </dialog>
        <div className="workspace-sheet">
          <Topbar onMenuClick={() => { setMobileMini(false); drawer.current?.showModal(); }} user={user} />
          <main className={pos ? "pos-page" : "page-body"}>{children}</main>
        </div>
      </div>
    </MotionConfig>
  );
}
