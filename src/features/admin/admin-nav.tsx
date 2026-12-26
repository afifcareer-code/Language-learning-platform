"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/localization/client";
import { cn } from "@/shared/cn";

const TABS = [
  { href: "/admin", label: "admin.nav.overview" },
  { href: "/admin/accounts", label: "admin.nav.accounts" },
  { href: "/admin/content", label: "admin.nav.content" },
  { href: "/admin/backup", label: "admin.nav.backup" },
] as const;

export function AdminNav() {
  const pathname = usePathname();
  const t = useT();
  return (
    <nav
      aria-label={t("admin.title")}
      className="-mx-4 overflow-x-auto border-b border-line px-4 md:mx-0 md:px-0"
    >
      <ul className="flex gap-1">
        {TABS.map(({ href, label }) => {
          const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-12 items-center border-b-2 px-3 font-medium whitespace-nowrap",
                  active ? "border-accent text-accent" : "border-transparent text-muted hover:text-ink",
                )}
              >
                {t(label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
