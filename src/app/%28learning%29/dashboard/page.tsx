import Link from "next/link";
import { ProgressRing } from "@/components/ProgressRing";
import { getJapaneseDataset } from "@/languages/japanese/content";
import { createTranslator, pickLocalized } from "@/localization/translator";
import { getLearningContext } from "@/server/services/learning-context";
import { getLearningOverview } from "@/server/services/overview";
import { getPracticeHubProgress } from "@/server/services/practice-hub";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const ctx = await getLearningContext();
  const t = createTranslator(ctx.locale);
  const overview = getLearningOverview(ctx.levelSlug, ctx.locale);
  const gymProgress = getPracticeHubProgress();
  const ds = getJapaneseDataset();
  const lang = ds.languages.find((l) => l.code === ctx.languageCode) ?? ds.languages[0];

  const currentLessonTitle = overview.currentLesson
    ? pickLocalized(overview.currentLesson.lesson.title, ctx.locale)
    : "";
  const readinessThreshold = Math.ceil(overview.learningReadiness.total * 0.8);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t.t("dashboard.title", { name: ctx.learner.displayName })}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {lang.nativeName} {t.t(`languages.names.${lang.code}`)} ·{" "}
            {pickLocalized(overview.level.title, ctx.locale)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/learn"
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium hover:border-teal-600/50"
          >
            {t.t("dashboard.viewPath")}
          </Link>
          {(ctx.levelSlug === "n5" || ctx.levelSlug === "n4") && (
            <Link
              href="/proficiency"
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium hover:border-teal-600/50"
            >
              {t.t("proficiency.title")}
            </Link>
          )}
        </div>
      </div>

      {/* 3 Separate Progress Measures */}
      <section className="space-y-3">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <ProgressRing ratio={overview.courseProgress.ratio} size={60} />
            <div>
              <div className="text-sm font-semibold">
                {t.t("dashboard.metrics.courseProgress")}
              </div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                {t.t("dashboard.metrics.courseProgressDetail", {
                  completed: overview.courseProgress.completed,
                  total: overview.courseProgress.total,
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <ProgressRing ratio={overview.skillMastery.ratio} size={60} />
            <div>
              <div className="text-sm font-semibold">
                {t.t("dashboard.metrics.skillMastery")}
              </div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                {t.t("dashboard.metrics.skillMasteryDetail", {
                  demonstrated: overview.skillMastery.demonstrated,
                  total: overview.skillMastery.total,
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <ProgressRing ratio={overview.learningReadiness.ratio} size={60} />
            <div>
              <div className="text-sm font-semibold">
                {t.t("dashboard.metrics.readiness")}
              </div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                {overview.learningReadiness.isReady
                  ? t.t("dashboard.metrics.readinessReady", {
                      lesson: currentLessonTitle,
                    })
                  : t.t("dashboard.metrics.readinessNotReady", {
                      lesson: currentLessonTitle,
                      ready: overview.learningReadiness.ready,
                      total: overview.learningReadiness.total,
                      threshold: readinessThreshold,
                    })}
              </div>
            </div>
          </div>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          {t.t("dashboard.metrics.explainer")}
        </p>
      </section>

      {/* Continue learning + Recommendations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-400">
            {t.t("dashboard.continue.title")}
          </div>
          {overview.nextActivity && overview.currentLesson ? (
            <>
              <h2 className="mt-2 text-xl font-bold">
                {overview.nextActivity.text[ctx.locale].title}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                {currentLessonTitle}
              </p>
              <p className="mt-3 rounded-xl bg-[var(--surface-muted)] p-3 text-sm">
                <span className="font-semibold">
                  {t.t("dashboard.continue.objective")}:{" "}
                </span>
                {overview.nextActivity.text[ctx.locale].objective}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href={`/activities/${overview.nextActivity.id}`}
                  className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 dark:bg-teal-600"
                >
                  {t.t("common.actions.continue")}
                </Link>
                <Link
                  href={`/learn/${overview.currentLesson.lesson.slug}`}
                  className="rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-medium hover:border-teal-600/50"
                >
                  {t.t("common.actions.details")}
                </Link>
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              {t.t("dashboard.continue.noContent")}
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <h2 className="text-base font-bold">
            {t.t("dashboard.recommendations.title")}
          </h2>
          {overview.recommendations.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--text-muted)]">
              {t.t("dashboard.recommendations.allCaughtUp")}
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {overview.recommendations.map((rec) => {
                let title = rec.activityTitle ?? "";
                if (rec.kind === "review") {
                  title = t.plural("dashboard.recommendations.review", rec.count ?? 0, {
                    skill: rec.skill ?? "",
                  });
                } else if (rec.kind === "weak") {
                  title = t.plural("dashboard.recommendations.practice", rec.count ?? 0, {
                    skill: rec.skill ?? "",
                  });
                } else if (rec.kind === "confusion") {
                  title = t.t("dashboard.recommendations.confusion", {
                    a: rec.pairA ?? "",
                    b: rec.pairB ?? "",
                  });
                }

                const reason =
                  rec.reason === "confused_pair"
                    ? t.t("dashboard.recommendations.reasons.confused_pair", {
                        count: rec.count ?? 2,
                      })
                    : t.t(`dashboard.recommendations.reasons.${rec.reason}`);

                return (
                  <li key={rec.id}>
                    <Link
                      href={rec.href}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 transition hover:border-teal-600/50"
                    >
                      <div>
                        <div className="text-sm font-semibold">{title}</div>
                        <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {reason}
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-teal-700 dark:text-teal-400">
                        {t.t("common.actions.start")} →
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Practice Summary + Week + Mastery by skill */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <h2 className="text-base font-bold">{t.t("dashboard.practice.title")}</h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {t.t("dashboard.practice.description")}
          </p>
          <div className="mt-4 space-y-2">
            {gymProgress.slice(0, 4).map((skill) => {
              const stage = skill.stages.find(
                (s) => s.spec.id === skill.recommendedStageId,
              );
              return (
                <div
                  key={skill.skillId}
                  className="flex items-center justify-between rounded-lg bg-[var(--surface-muted)] px-3 py-2 text-xs"
                >
                  <span className="font-semibold">
                    {t.t(`practice.skills.${skill.skillId}`)}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {stage ? t.t(`practice.focus.${stage.spec.focus}`) : "—"}
                  </span>
                </div>
              );
            })}
          </div>
          <Link
            href="/practice"
            className="mt-4 inline-block text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            {t.t("dashboard.practice.open")} →
          </Link>
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <h2 className="text-base font-bold">{t.t("dashboard.week.title")}</h2>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-[var(--surface-muted)] p-4">
              <div className="text-xs text-[var(--text-muted)]">
                {t.t("dashboard.week.attempts")}
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums">
                {overview.weekStats.attempts}
              </div>
            </div>
            <div className="rounded-xl bg-[var(--surface-muted)] p-4">
              <div className="text-xs text-[var(--text-muted)]">
                {t.t("dashboard.week.accuracy")}
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums">
                {overview.weekStats.accuracy !== null
                  ? `${Math.round(overview.weekStats.accuracy * 100)}%`
                  : "—"}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <h2 className="text-base font-bold">{t.t("dashboard.masteryBySkill")}</h2>
          <div className="mt-4 space-y-3">
            {overview.masteryBySkill.map((sk) => (
              <div key={sk.skillId}>
                <div className="flex justify-between text-xs font-medium">
                  <span>{sk.label}</span>
                  <span className="tabular-nums text-[var(--text-muted)]">
                    {sk.demonstrated}/{sk.total}
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                  <div
                    className="h-full rounded-full bg-teal-700 dark:bg-teal-400"
                    style={{ width: `${Math.round(sk.ratio * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
