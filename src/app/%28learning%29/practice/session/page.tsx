import Link from "next/link";
import { notFound } from "next/navigation";
import { PracticeSessionClient } from "@/features/practice/PracticeSessionClient";
import { getPracticeStrings } from "@/features/practice/session-strings";
import { createTranslator } from "@/localization/translator";
import { getLearningContext } from "@/server/services/learning-context";
import { buildSpecialSession } from "@/server/services/practice";

export const dynamic = "force-dynamic";

export default async function SpecialPracticeSessionPage({
  searchParams,
}: {
  searchParams: Promise<{
    kind?: string;
    a?: string;
    b?: string;
    practiceSkill?: string;
    stage?: string;
    level?: string;
    section?: string;
  }>;
}) {
  const sp = await searchParams;
  const kind = sp.kind;
  if (
    kind !== "review" &&
    kind !== "weak" &&
    kind !== "confusion" &&
    kind !== "stage" &&
    kind !== "assessment"
  ) {
    notFound();
  }

  const ctx = await getLearningContext();
  const session = buildSpecialSession(
    {
      kind,
      a: sp.a,
      b: sp.b,
      practiceSkill: sp.practiceSkill,
      stage: sp.stage,
      level: sp.level,
      section: sp.section,
    },
    ctx.locale,
  );

  if (!session) notFound();
  const t = createTranslator(ctx.locale);
  const strings = getPracticeStrings(ctx.locale);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={kind === "assessment" ? "/proficiency" : "/practice"}
          className="text-sm font-medium text-teal-700 hover:underline dark:text-teal-400"
        >
          ← {kind === "assessment" ? t.t("proficiency.title") : t.t("common.nav.practice")}
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          {session.title}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {session.objective}
        </p>
      </div>

      <PracticeSessionClient session={session} strings={strings} />
    </div>
  );
}
