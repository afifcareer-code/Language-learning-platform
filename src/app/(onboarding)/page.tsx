import { LandingOverview } from "@/features/onboarding/landing-overview";
import { getI18n } from "@/localization/server";
import { getContextOrNull } from "@/server/context";
import { readEnv } from "@/server/env";
import { getCurrentLearningContext } from "@/server/learning-context";
import { listLanguages } from "@/server/services/learning-context";

/**
 * Entry point: always presents the public customer overview, with contextual
 * CTAs for signing in, choosing a language, or continuing to the dashboard.
 */
export default async function EntryPage() {
  const [{ db, learner }, context, { t }] = await Promise.all([
    getContextOrNull(),
    getCurrentLearningContext(),
    getI18n(),
  ]);
  const languages = await listLanguages(db);
  return (
    <LandingOverview
      t={t}
      languages={languages}
      isSignedIn={Boolean(learner)}
      hasLanguage={Boolean(context)}
      authEnabled={readEnv().AUTH_MODE === "accounts"}
    />
  );
}
