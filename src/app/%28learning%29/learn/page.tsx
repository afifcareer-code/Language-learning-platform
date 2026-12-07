import Link from "next/link";
import { switchLevelAction } from "@/app/actions";
import { getJapaneseDataset } from "@/languages/japanese/content";
import { createTranslator, pickLocalized } from "@/localization/translator";
import { getLearningContext } from "@/server/services/learning-context";
import { getLearningOverview } from "@/server/services/overview";

export const dynamic = "force-dynamic";

export default async function LearnPathPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getLearningContext();
  const t = createTranslator(ctx.locale);
  const ds = getJapaneseDataset();

  const viewedLevelSlug = sp.level && ds.levels.some((l) => l.slug === sp.level && l.courses.length > 0)
    ? sp.level
    : ctx.levelSlug;

  const overview = getLearningOverview(viewedLevelSlug, ctx.locale);
  const lang = ds.languages.find((l) => l.code === ctx.languageCode) ?? ds.languages[0];
  const frameworkName = t.t(`languages.frameworks.${lang.proficiencyFramework}`);
  const viewedTitle = pickLocalized(overview.level.title, ctx.locale);
  const currentLevelObj = ds.levels.find((l) => l.slug === ctx.levelSlug) ?? ds.levels[0];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t.t("learning.path.title")}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {t.t("learning.path.description", {
              language: t.t(`languages.names.${lang.code}`),
              framework: frameworkName,
            })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/learn/kanji"
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium hover:border-teal-600/50"
          >
            {t.t("learning.kanji.open")}
          </Link>
          {(viewedLevelSlug === "n5" || viewedLevelSlug === "n4") && (
            <Link
              href={`/proficiency?level=${viewedLevelSlug}`}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium hover:border-teal-600/50"
            >
              {t.t("learning.path.viewProficiency")}
            </Link>
          )}
        </div>
      </div>

      {/* Levels strip */}
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          {t.t("learning.path.levels")}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ds.levels.map((lvl) => {
            const available = lvl.courses.length > 0;
            const isCurrent = lvl.slug === ctx.levelSlug;
            const isViewing = lvl.slug === viewedLevelSlug;

            return (
              <div
                key={lvl.slug}
                className={`flex flex-col justify-between rounded-2xl border p-4 ${
                  isViewing
                    ? "border-teal-600 bg-[var(--surface)] shadow-sm"
                    : available
                      ? "border-[var(--border)] bg-[var(--surface)]"
                      : "border-[var(--border)] bg-[var(--surface-muted)] opacity-65"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">
                      {pickLocalized(lvl.title, ctx.locale)}
                    </span>
                    <span className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-medium text-[var(--text-muted)]">
                      {isCurrent
                        ? t.t("learning.path.status.current")
                        : available
                          ? t.t("learning.path.status.available")
                          : t.t("learning.path.status.locked")}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {pickLocalized(lvl.description, ctx.locale)}
                  </p>
                </div>

                {available && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {!isViewing && (
                      <Link
                        href={`/learn?level=${lvl.slug}`}
                        className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:border-teal-600"
                      >
                        {t.t("learning.path.view")}
                      </Link>
                    )}
                    {!isCurrent && (
                      <form action={switchLevelAction}>
                        <input type="hidden" name="levelSlug" value={lvl.slug} />
                        <button
                          type="submit"
                          className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          {t.t("learning.path.switch")}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {viewedLevelSlug !== ctx.levelSlug && (
        <div className="rounded-xl border border-teal-600/30 bg-teal-50/50 px-4 py-3 text-sm dark:bg-teal-950/30">
          {t.t("learning.path.viewing", {
            level: viewedTitle,
            current: pickLocalized(currentLevelObj.title, ctx.locale),
          })}
        </div>
      )}

      {/* Courses & Lessons */}
      {overview.courses.map((course) => {
        const courseLessons = overview.lessons.filter(
          (l) => l.lesson.courseSlug === course.slug,
        );
        return (
          <section key={course.slug} className="space-y-4">
            <div>
              <h2 className="text-xl font-bold">
                {pickLocalized(course.title, ctx.locale)}
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                {pickLocalized(course.description, ctx.locale)}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {courseLessons.map((lo, idx) => {
                const isCurrent =
                  overview.currentLesson?.lesson.slug === lo.lesson.slug;
                return (
                  <Link
                    key={lo.lesson.slug}
                    href={`/learn/${lo.lesson.slug}`}
                    className={`flex flex-col justify-between rounded-2xl border p-5 transition hover:border-teal-600 ${
                      isCurrent
                        ? "border-teal-600 bg-[var(--surface)] shadow-sm"
                        : "border-[var(--border)] bg-[var(--surface)]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                        <span>
                          {t.t("learning.lessonNumber", { n: idx + 1 })}
                        </span>
                        {isCurrent && (
                          <span className="rounded-md bg-teal-50 px-2 py-0.5 font-semibold text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                            {t.t("learning.current")}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 font-bold">
                        {pickLocalized(lo.lesson.title, ctx.locale)}
                      </h3>
                      {lo.lesson.objective && (
                        <p className="mt-1 line-clamp-2 text-xs text-[var(--text-muted)]">
                          {pickLocalized(lo.lesson.objective, ctx.locale)}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs text-[var(--text-muted)]">
                      <span>
                        {t.t("learning.activitiesProgress", {
                          completed: lo.completedActivities,
                          total: lo.totalActivities,
                        })}
                      </span>
                      <span className="font-semibold text-teal-700 dark:text-teal-400">
                        {Math.round(lo.readiness.ratio * 100)}%
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
