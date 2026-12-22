import Link from "next/link";
import { notFound } from "next/navigation";
import { PracticeSessionClient } from "@/features/practice/PracticeSessionClient";
import { getPracticeStrings } from "@/features/practice/session-strings";
import { getJapaneseDataset } from "@/languages/japanese/content";
import { createTranslator } from "@/localization/translator";
import { getLearningContext } from "@/server/services/learning-context";
import { buildActivitySession } from "@/server/services/practice";

export const dynamic = "force-dynamic";

export default async function ActivityPage({
  params,
}: {
  params: Promise<{ activityId: string }>;
}) {
  const { activityId } = await params;
  const ctx = await getLearningContext();
  const ds = getJapaneseDataset();
  const act = ds.activitiesById.get(activityId);
  const session = buildActivitySession(activityId, ctx.locale);
  if (!act || !session) notFound();

  const t = createTranslator(ctx.locale);
  const strings = getPracticeStrings(ctx.locale);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/learn/${act.lessonId}`}
          className="text-sm font-medium text-teal-700 hover:underline dark:text-teal-400"
        >
          ← {t.t("common.nav.learn")}
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          {session.title}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {session.objective}
        </p>
        {session.explanation && (
          <p className="mt-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs text-[var(--text-muted)]">
            <span className="font-semibold text-[var(--text)]">
              {t.t("learning.why")}:{" "}
            </span>
            {session.explanation}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
          <span className="font-semibold text-[var(--text)]">
            {t.t("learning.successCriteria")}:
          </span>
          {act.successCriteria.map((c) => (
            <span
              key={c}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5"
            >
              {t.t(`common.criteria.${c}`)}
            </span>
          ))}
        </div>
      </div>

      <PracticeSessionClient session={session} strings={strings} />
    </div>
  );
}
