import Link from "next/link";
import { needsRemediation } from "@/core/analytics/engine";
import { getJapaneseDataset } from "@/languages/japanese/content";
import { createTranslator, pickLocalized } from "@/localization/translator";
import { getStore } from "@/server/db/store";
import { getLearningContext } from "@/server/services/learning-context";
import { getItemLabel, getLearningOverview } from "@/server/services/overview";
import { getPracticeHubProgress } from "@/server/services/practice-hub";

export const dynamic = "force-dynamic";

export default async function PracticeHubPage() {
  const ctx = await getLearningContext();
  const t = createTranslator(ctx.locale);
  const overview = getLearningOverview(ctx.levelSlug, ctx.locale);
  const gymSkills = getPracticeHubProgress();
  const store = getStore();
  const ds = getJapaneseDataset();

  const openConfusions = Object.values(store.confusionPairs).filter(needsRemediation);
  const currentLessonName = overview.currentLesson
    ? pickLocalized(overview.currentLesson.lesson.title, ctx.locale)
    : pickLocalized(overview.level.title, ctx.locale);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t.t("practice.title")}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {t.t("practice.description", { lesson: currentLessonName })}
        </p>
      </div>

      {/* Focused practice (weak items + confusion pairs + current lesson activities) */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold">{t.t("practice.focusTitle")}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <div>
              <h3 className="font-bold">{t.t("practice.weakItems")}</h3>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {overview.weakItemCount > 0
                  ? t.plural("common.units.items", overview.weakItemCount)
                  : t.t("practice.weakItemsEmpty")}
              </p>
            </div>
            {overview.weakItemCount > 0 && (
              <div className="mt-4">
                <Link
                  href="/practice/session?kind=weak"
                  className="inline-flex rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  {t.t("common.actions.start")}
                </Link>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <h3 className="font-bold">{t.t("practice.confusionPairs")}</h3>
            {openConfusions.length === 0 ? (
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {t.t("progress.confusion.empty")}
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {openConfusions.slice(0, 4).map((cp) => {
                  const aLabel = getItemLabel(cp.itemAId, ctx.locale);
                  const bLabel = getItemLabel(cp.itemBId, ctx.locale);
                  return (
                    <li
                      key={cp.id}
                      className="flex items-center justify-between rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-sm"
                    >
                      <span className="font-semibold">
                        {aLabel} / {bLabel}
                      </span>
                      <Link
                        href={`/practice/session?kind=confusion&a=${encodeURIComponent(cp.itemAId)}&b=${encodeURIComponent(cp.itemBId)}`}
                        className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                      >
                        {t.t("progress.confusion.practice")}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Skill Gym */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold">{t.t("practice.hub.gymTitle")}</h2>
          <p className="text-sm text-[var(--text-muted)]">
            {t.t("practice.hub.gymDescription")}
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {gymSkills.map((skill) => {
            const skillTitle = t.t(`practice.skills.${skill.skillId}`);
            const nextStage = skill.stages.find(
              (s) => s.spec.id === skill.recommendedStageId,
            );
            const reasonText =
              skill.reason === "regress" && skill.weakStageId
                ? t.t("practice.reason.regress", {
                    weak: t.t(`practice.focus.${skill.weakStageId}`),
                    stage: nextStage
                      ? t.t(`practice.focus.${nextStage.spec.focus}`)
                      : "",
                  })
                : t.t(`practice.reason.${skill.reason}`);

            return (
              <div
                key={skill.skillId}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold">{skillTitle}</h3>
                    {nextStage && (
                      <Link
                        href={`/practice/session?kind=stage&practiceSkill=${encodeURIComponent(skill.skillId)}&stage=${encodeURIComponent(nextStage.spec.id)}`}
                        className="rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                      >
                        {t.t("common.actions.start")}
                      </Link>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {reasonText}
                  </p>

                  <ol className="mt-4 space-y-2">
                    {skill.stages.map((st, idx) => {
                      const canLaunch =
                        st.spec.availability === "available" &&
                        st.status !== "locked" &&
                        st.status !== "planned";
                      return (
                        <li
                          key={st.spec.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[var(--text-muted)]">
                              {t.t("practice.hub.stageNumber", { n: idx + 1 })}
                            </span>
                            <span className="font-medium">
                              {t.t(`practice.focus.${st.spec.focus}`)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            {st.recentAccuracy !== null && (
                              <span className="tabular-nums text-[var(--text-muted)]">
                                {Math.round(st.recentAccuracy * 100)}%
                              </span>
                            )}
                            <span className="rounded bg-[var(--surface)] px-2 py-0.5 text-[11px] font-medium">
                              {t.t(`practice.stageStatus.${st.status}`)}
                            </span>
                            {canLaunch && (
                              <Link
                                href={`/practice/session?kind=stage&practiceSkill=${encodeURIComponent(skill.skillId)}&stage=${encodeURIComponent(st.spec.id)}`}
                                className="font-semibold text-teal-700 hover:underline dark:text-teal-400"
                              >
                                {t.t("common.actions.start")}
                              </Link>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Current lesson skills */}
      {overview.currentLesson && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{t.t("practice.hub.lessonTitle")}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {overview.currentLesson.activities.map(({ activity }) => {
              const lessonObj = ds.lessonsBySlug.get(activity.lessonId);
              return (
                <Link
                  key={activity.id}
                  href={`/activities/${activity.id}`}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:border-teal-600"
                >
                  <div className="text-xs font-medium text-[var(--text-muted)]">
                    {lessonObj ? pickLocalized(lessonObj.title, ctx.locale) : ""}
                  </div>
                  <div className="mt-1 font-semibold">
                    {activity.text[ctx.locale].title}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
