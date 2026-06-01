"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/ui";

const ITEMS = [
  { href: "/", label: "Table", icon: "🏆", exact: true },
  { href: "/buzz", label: "Buzz", icon: "🔮" },
  { href: "/draw", label: "Draw", icon: "🎲" },
  { href: "/groups", label: "Groups", icon: "🗂️" },
  { href: "/knockout", label: "Knockout", icon: "🏟️" },
  { href: "/admin", label: "Admin", icon: "⚙️" },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-pitch-800/85 backdrop-blur-md">
      <div className="mx-auto grid max-w-screen-sm grid-cols-6">
        {ITEMS.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors",
                active ? "text-lime" : "text-white/55 hover:text-white/80",
              )}
            >
              <span className={cn("text-lg leading-none transition-transform", active && "scale-110")}>
                {item.icon}
              </span>
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
