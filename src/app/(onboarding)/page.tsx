import { redirect } from "next/navigation";
import { LandingOverview } from "@/features/onboarding/landing-overview";
import { LanguageSelection } from "@/features/onboarding/language-selection";
import { getI18n } from "@/localization/server";
import { getContextOrNull } from "@/server/context";
import { getCurrentLearningContext } from "@/server/learning-context";
import { listLanguages } from "@/server/services/learning-context";

/**
 * Entry point. Signed-out visitors see the public customer overview;
 * signed-in learners with a language go to /dashboard, or pick a language first.
 */
export default async function EntryPage() {
  if (await getCurrentLearningContext()) redirect("/dashboard");
  const { db, learner } = await getContextOrNull();
  const { t } = await getI18n();
  const languages = await listLanguages(db);
  if (!learner) {
    return <LandingOverview t={t} languages={languages} />;
  }
  return <LanguageSelection t={t} languages={languages} started={{}} current={null} />;
}
