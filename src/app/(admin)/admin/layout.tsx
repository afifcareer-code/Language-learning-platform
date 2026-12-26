import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { LogoMark } from "@/components/logo";
import { AdminNav } from "@/features/admin/admin-nav";
import { UiLocaleSwitcher } from "@/features/shell/ui-locale-switcher";
import { getI18n } from "@/localization/server";
import { requireAdminPage } from "@/server/auth/admin";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("admin.title"), robots: { index: false } };
}

/** Shell for the admin area. It needs no learning language, unlike the learning shell. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdminPage();
  const { t } = await getI18n();
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4 md:py-6">
        <Link href="/admin" className="flex items-center gap-3 font-semibold">
          <LogoMark />
          <span>{t("admin.title")}</span>
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/" className="inline-flex min-h-11 items-center text-sm font-medium text-accent">
            {t("admin.back")}
          </Link>
          <UiLocaleSwitcher compact="below-xl" />
        </div>
      </header>
      <AdminNav />
      <main className="pt-6 md:pt-8">{children}</main>
    </div>
  );
}
