"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ClipboardList, Megaphone, LayoutGrid, BarChart3, Settings, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Role } from "@prisma/client";

const residentLinks = [
  { href: "/complaints", label: "My complaints", icon: ClipboardList },
  { href: "/notices", label: "Notice board", icon: Megaphone },
];

const adminLinks = [
  { href: "/admin", label: "Complaint queue", icon: LayoutGrid },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/notices", label: "Notice board", icon: Megaphone },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function Nav({ role, name }: { role: Role; name: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const links = role === "ADMIN" ? adminLinks : residentLinks;

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-20 border-b border-hairline bg-card/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="h-5 w-1.5 rounded-sm bg-hazard" aria-hidden />
          <span className="font-display text-[13px] font-bold uppercase tracking-eyebrow">
            Maintenance Desk
          </span>
        </Link>

        <nav className="flex flex-1 items-center gap-1 overflow-x-auto">
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== "/notices" && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                  active ? "bg-ink text-paper" : "text-graphite hover:bg-paper",
                )}
              >
                <Icon size={14} strokeWidth={2} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <span className="hidden text-right sm:block">
            <span className="block text-[13px] font-medium leading-tight">{name}</span>
            <span className="eyebrow">{role === "ADMIN" ? "Committee" : "Resident"}</span>
          </span>
          <button
            onClick={signOut}
            aria-label="Sign out"
            className="rounded-[6px] p-2 text-concrete hover:bg-paper hover:text-ink"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
