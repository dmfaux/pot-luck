"use client";

import Link from "next/link";
import { useAdmin } from "@/components/AdminContext";

export function SiteHeader() {
  const { isAdmin } = useAdmin();
  return (
    <header className="sticky top-0 z-20 -mb-px border-b border-white/10 bg-pitch-900/70 px-4 py-3 backdrop-blur-md">
      <div className="mx-auto flex max-w-screen-sm items-center justify-between">
        <Link href="/" className="group flex items-baseline gap-2">
          <span className="text-2xl leading-none">🍀</span>
          <span className="font-display text-2xl tracking-wide text-white">
            POT&nbsp;LUCK
          </span>
          <span className="hidden text-[11px] font-medium uppercase tracking-[0.2em] text-lime/80 sm:inline">
            WC&nbsp;2026
          </span>
        </Link>
        {isAdmin ? (
          <Link
            href="/admin"
            className="chip border-lime/40 bg-lime/10 text-lime"
            title="You are in admin mode"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-lime" /> Admin
          </Link>
        ) : null}
      </div>
    </header>
  );
}
