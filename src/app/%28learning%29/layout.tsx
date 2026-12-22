import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getJapaneseDataset } from "@/languages/japanese/content";
import { createTranslator, pickLocalized } from "@/localization/translator";
import { getLearningContext } from "@/server/services/learning-context";
import { getLearningOverview } from "@/server/services/overview";

export const dynamic = "force-dynamic";

export default async function LearningLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getLearningContext();
  if (!ctx.hasOnboarding) {
    redirect("/");
  }

  const t = createTranslator(ctx.locale);
  const ds = getJapaneseDataset();
  const lang = ds.languages.find((l) => l.code === ctx.languageCode) ?? ds.languages[0];
  const overview = getLearningOverview(ctx.levelSlug, ctx.locale);

  const langLabel = `${lang.nativeName} ${t.t(`languages.names.${lang.code}`)}`;
  const levelLabel = pickLocalized(overview.level.title, ctx.locale);
  const lessonLabel = overview.currentLesson
    ? pickLocalized(overview.currentLesson.lesson.title, ctx.locale)
    : "";
  const contextLabel = lessonLabel
    ? `${langLabel} · ${levelLabel} · ${lessonLabel}`
    : `${langLabel} · ${levelLabel}`;

  return (
    <AppShell
      locale={ctx.locale}
      activeNav="dashboard"
      contextLabel={contextLabel}
      returnTo="/dashboard"
      dueReviewCount={overview.dueReviewCount}
    >
      {children}
    </AppShell>
  );
}
