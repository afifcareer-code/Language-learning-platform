import Link from "next/link";
import { redirect } from "next/navigation";
import { setLocaleAction } from "@/app/actions";
import type { Locale } from "@/core/learning/types";
import { getJapaneseDataset } from "@/languages/japanese/content";
import { createTranslator } from "@/localization/translator";
import { getLearningContext } from "@/server/services/learning-context";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const ctx = await getLearningContext();
  if (ctx.hasOnboarding) {
    redirect("/dashboard");
  }

  const t = createTranslator(ctx.locale);
  const ds = getJapaneseDataset();
  const nextLocale: Locale = ctx.locale === "en" ? "id" : "en";
  const currentLangLabel = ctx.locale === "id" ? "Bahasa Indonesia" : "English";

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
        <span className="text-base font-bold tracking-tight">
          {t.t("common.appName")}
        </span>
        <form action={setLocaleAction}>
          <input type="hidden" name="locale" value={nextLocale} />
          <input type="hidden" name="returnTo" value="/" />
          <button
            type="submit"
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium hover:border-teal-600/50"
          >
            🌐 {currentLangLabel} ▾
          </button>
        </form>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {t.t("onboarding.title")}
        </h1>
        <p className="mt-2 max-w-2xl text-base text-[var(--text-muted)]">
          {t.t("onboarding.subtitle")}
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ds.languages.map((lang) => {
            const available = lang.status === "available";
            const localizedName = t.t(`languages.names.${lang.code}`);
            const frameworkName = t.t(
              `languages.frameworks.${lang.proficiencyFramework}`,
            );

            return (
              <div
                key={lang.code}
                className={`flex flex-col justify-between rounded-2xl border p-5 ${
                  available
                    ? "border-[var(--border)] bg-[var(--surface)] shadow-sm"
                    : "border-[var(--border)] bg-[var(--surface-muted)] opacity-75"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      {frameworkName}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                        available
                          ? "bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                          : "bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-400"
                      }`}
                    >
                      {t.t(`languages.status.${lang.status}`)}
                    </span>
                  </div>
                  <h2 className="mt-3 text-xl font-bold">{lang.nativeName}</h2>
                  <p className="text-sm text-[var(--text-muted)]">{localizedName}</p>
                </div>

                <div className="mt-5">
                  {available ? (
                    <Link
                      href={`/languages/${lang.code}`}
                      className="inline-flex w-full items-center justify-center rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                    >
                      {t.t("onboarding.choose")}
                    </Link>
                  ) : (
                    <span className="inline-flex w-full items-center justify-center rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-medium text-[var(--text-muted)]">
                      {t.t("languages.status.coming_soon")}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
