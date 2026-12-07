import Link from "next/link";
import { createTranslator, pickLocalized } from "@/localization/translator";
import { getLearningContext } from "@/server/services/learning-context";
import { getProficiencyOverview } from "@/server/services/proficiency";

export const dynamic = "force-dynamic";

export default async function ProficiencyPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getLearningContext();
  const t = createTranslator(ctx.locale);

  const targetLevel =
    sp.level === "n4" || sp.level === "n5"
      ? sp.level
      : ctx.levelSlug === "n4"
        ? "n4"
        : "n5";

  const prof = getProficiencyOverview(targetLevel);
  if (!prof) return null;

  const examCompetencies = prof.competencies.filter((c) => c.spec.examAligned);
  const platformCompetencies = prof.competencies.filter((c) => !c.spec.examAligned);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t.t("proficiency.levelTitle", { framework: prof.frameworkLevel })}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {t.t("proficiency.description")}
          </p>
        </div>

        <div className="flex gap-2">
          {(["n5", "n4"] as const).map((lvl) => (
            <Link
              key={lvl}
              href={`/proficiency?level=${lvl}`}
              className={`rounded-xl px-4 py-2 text-xs font-semibold uppercase ${
                targetLevel === lvl
                  ? "bg-teal-700 text-white"
                  : "border border-[var(--border)] bg-[var(--surface)]"
              }`}
            >
              {lvl}
            </Link>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-xs text-[var(--text-muted)]">
        <span className="font-semibold text-[var(--text)]">
          {t.t("proficiency.internalStandard")}:{" "}
        </span>
        {t.t("proficiency.internalStandardNote", {
          framework: prof.frameworkLevel,
        })}
      </div>

      {/* Prerequisite + Readiness */}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <h2 className="text-base font-bold">
            {t.t("proficiency.prerequisite.title", {
              level: prof.prerequisiteLevel.toUpperCase(),
            })}
          </h2>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            {prof.prerequisiteMet
              ? t.t("proficiency.prerequisite.met", {
                  target: prof.frameworkLevel,
                })
              : t.t("proficiency.prerequisite.unmet", {
                  level: prof.prerequisiteLevel.toUpperCase(),
                })}
          </p>
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">{t.t("proficiency.readiness.title")}</h2>
            <span className="rounded-md bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
              {t.t(`proficiency.readiness.state.${prof.readiness.state}`)}
            </span>
          </div>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            {t.t(`proficiency.readiness.summary.${prof.readiness.state}`)}
          </p>
          {prof.readiness.gaps.length > 0 && (
            <div className="mt-3">
              <div className="text-xs font-semibold text-[var(--text-muted)]">
                {t.t("proficiency.readiness.gaps")}
              </div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[var(--text-muted)]">
                {prof.readiness.gaps.map((g, idx) => (
                  <li key={idx}>
                    {t.t(`proficiency.readiness.reasons.${g.code}`, {
                      competency: g.competencyTitle
                        ? pickLocalized(g.competencyTitle, ctx.locale)
                        : "",
                    })}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Competencies */}
      {[
        { title: t.t("proficiency.competencies.examTitle"), list: examCompetencies },
        { title: t.t("proficiency.competencies.platformTitle"), list: platformCompetencies },
      ].map((grp) => (
        <section key={grp.title} className="space-y-3">
          <h2 className="text-lg font-bold">{grp.title}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {grp.list.map((c) => (
              <div
                key={c.spec.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase text-[var(--text-muted)]">
                    {t.t(`proficiency.domains.${c.spec.domain}`)}
                  </span>
                  <span className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-medium">
                    {t.t(`proficiency.competencies.status.${c.status}`)}
                  </span>
                </div>
                <h3 className="mt-1 font-bold">
                  {pickLocalized(c.spec.title, ctx.locale)}
                </h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {c.status === "planned"
                    ? t.t("proficiency.competencies.planned")
                    : t.t("proficiency.competencies.evidence", {
                        secure: c.secureItems,
                        total: c.totalItems,
                        retained: c.retainedItems,
                      })}
                </p>
              </div>
            ))}
          </div>
        </section>
      ))}

      {/* Mock Assessment */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{t.t("proficiency.assessment.title")}</h2>
          {prof.overallAssessment.taken && (
            <span className="text-sm font-bold text-teal-700 dark:text-teal-400">
              {t.t("proficiency.assessment.overall", {
                correct: prof.overallAssessment.correct,
                total: prof.overallAssessment.total,
                score: `${Math.round(prof.overallAssessment.score * 100)}%`,
              })}
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {t.t("proficiency.assessment.notOfficial")}
        </p>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {t.t("proficiency.assessment.intro")}
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {prof.assessmentSections.map((sec) => {
            const secName = t.t(`proficiency.assessment.sections.${sec.id}`);
            return (
              <div
                key={sec.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4"
              >
                <div>
                  <div className="font-bold">{secName}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {sec.result
                      ? t.t("proficiency.assessment.section", {
                          section: secName,
                          correct: sec.result.correct,
                          total: sec.result.total,
                          score: `${Math.round(sec.result.score * 100)}%`,
                        })
                      : t.t("proficiency.assessment.notTaken")}
                  </div>
                </div>
                <Link
                  href={`/practice/session?kind=assessment&level=${targetLevel}&section=${sec.id}`}
                  className="shrink-0 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  {t.t("proficiency.assessment.start", { section: secName })}
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      <p className="text-xs text-[var(--text-muted)]">
        {t.t("proficiency.disclaimer")}
      </p>
    </div>
  );
}
