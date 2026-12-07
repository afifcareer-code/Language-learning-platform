import Link from "next/link";
import { saveSettingsAction } from "@/app/actions";
import { getJapaneseDataset } from "@/languages/japanese/content";
import { createTranslator } from "@/localization/translator";
import { getLearningContext } from "@/server/services/learning-context";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getLearningContext();
  const t = createTranslator(ctx.locale);
  const ds = getJapaneseDataset();
  const lang = ds.languages.find((l) => l.code === ctx.languageCode) ?? ds.languages[0];

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t.t("settings.title")}
        </h1>
        {sp.saved === "1" && (
          <p className="mt-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
            {t.t("settings.saved")}
          </p>
        )}
      </div>

      <form
        action={saveSettingsAction}
        className="space-y-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm"
      >
        <div>
          <label
            htmlFor="displayName"
            className="block text-sm font-semibold"
          >
            {t.t("settings.name.label")}
          </label>
          <input
            id="displayName"
            name="displayName"
            type="text"
            defaultValue={ctx.learner.displayName}
            className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm outline-none focus:border-teal-600"
          />
        </div>

        <div>
          <label htmlFor="locale" className="block text-sm font-semibold">
            {t.t("settings.language.title")}
          </label>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {t.t("settings.language.description")}
          </p>
          <select
            id="locale"
            name="locale"
            defaultValue={ctx.locale}
            className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm outline-none focus:border-teal-600"
          >
            <option value="en">English</option>
            <option value="id">Bahasa Indonesia</option>
          </select>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border)] pt-4">
          <div>
            <div className="text-sm font-semibold">
              {t.t("settings.learningLanguage")}
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              {lang.nativeName} ({t.t(`languages.names.${lang.code}`)})
            </div>
          </div>
          <Link
            href="/languages"
            className="rounded-xl border border-[var(--border)] px-3.5 py-2 text-xs font-medium hover:border-teal-600"
          >
            {t.t("dashboard.change")}
          </Link>
        </div>

        <button
          type="submit"
          className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          {t.t("common.actions.save")}
        </button>
      </form>

      <section className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-xs text-[var(--text-muted)] shadow-sm">
        <h2 className="text-base font-bold text-[var(--text)]">
          {t.t("settings.credits.title")}
        </h2>
        <p>{t.t("settings.credits.audio")}</p>
        <p>{t.t("settings.credits.content")}</p>
        <p>{t.t("learning.kanji.credit")}</p>
      </section>
    </div>
  );
}
