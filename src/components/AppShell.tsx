import Link from "next/link";
import { setLocaleAction } from "@/app/actions";
import { NavLinks } from "@/components/NavLinks";
import type { Locale } from "@/core/learning/types";
import { createTranslator } from "@/localization/translator";

export function AppShell({
  locale,
  contextLabel,
  returnTo,
  dueReviewCount = 0,
  children,
}: {
  locale: Locale;
  activeNav?: string;
  contextLabel: string;
  returnTo: string;
  dueReviewCount?: number;
  children: React.ReactNode;
}) {
  const t = createTranslator(locale);
  const nextLocale: Locale = locale === "en" ? "id" : "en";
  const currentLangLabel = locale === "id" ? "Bahasa Indonesia" : "English";

  const navItems = [
    { key: "dashboard", href: "/dashboard", label: t.t("common.nav.dashboard") },
    { key: "learn", href: "/learn", label: t.t("common.nav.learn") },
    { key: "practice", href: "/practice", label: t.t("common.nav.practice") },
    {
      key: "review",
      href: "/review",
      label: t.t("common.nav.review"),
      badge: dueReviewCount > 0 ? dueReviewCount : undefined,
    },
    { key: "progress", href: "/progress", label: t.t("common.nav.progress") },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard"
              className="text-base font-bold tracking-tight text-[var(--text)]"
            >
              {t.t("common.appName")}
            </Link>
            <Link
              href="/learn"
              title={t.t("common.shell.learningPath")}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-medium text-[var(--text)] hover:border-teal-600/50"
            >
              {contextLabel}
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/languages"
              className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              {t.t("common.shell.changeLanguageShort")}
            </Link>

            <form action={setLocaleAction}>
              <input type="hidden" name="locale" value={nextLocale} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <button
                type="submit"
                title={t.t("common.shell.uiLanguage")}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] hover:border-teal-600/50"
              >
                🌐 {currentLangLabel} ▾
              </button>
            </form>

            <Link
              href="/settings"
              className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              {t.t("common.nav.settings")}
            </Link>
          </div>
        </div>

        <NavLinks items={navItems} />
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
