"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { Brand } from "./Brand";
import type { SessionUser } from "@/types";

export function Topbar({ onMenuClick, user }: { onMenuClick: () => void; user: SessionUser }) {
  return (
    <header className="mobile-head md:hidden">
      <button onClick={onMenuClick} className="grid h-11 w-11 place-items-center" aria-label="Buka menu navigasi">
        <Menu size={21} />
      </button>
      <Link href="/" className="flex items-center gap-2 font-display text-xl tracking-tight">
        <Brand className="h-8 w-8 text-white" /> Panasea
      </Link>
      <button aria-label="Buka menu akun" className="grid h-11 w-11 place-items-center" onClick={onMenuClick}>
        <span className="avatar">{user.name.slice(0, 1)}</span>
      </button>
    </header>
  );
}
