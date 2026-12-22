import { cookies } from "next/headers";
import type { Locale } from "@/core/learning/types";
import { getJapaneseDataset } from "@/languages/japanese/content";
import { isLocale } from "@/localization/translator";
import { getStore, saveStore, type LearnerProfile } from "@/server/db/store";

export const LOCALE_COOKIE = "llp_locale";

export interface LearningContext {
  learner: LearnerProfile;
  locale: Locale;
  hasOnboarding: boolean;
  languageCode: string;
  levelSlug: string;
}

export async function getLearningContext(): Promise<LearningContext> {
  const store = getStore();
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(LOCALE_COOKIE)?.value;
  const locale: Locale = isLocale(cookieLocale)
    ? cookieLocale
    : store.learner.locale;

  const hasOnboarding =
    Boolean(store.learner.targetLanguage) && Boolean(store.learner.currentLevel);

  return {
    learner: store.learner,
    locale,
    hasOnboarding,
    languageCode: store.learner.targetLanguage ?? "ja",
    levelSlug: store.learner.currentLevel ?? "foundation",
  };
}

export function setLearnerSelection(languageCode: string, levelSlug: string) {
  const store = getStore();
  const ds = getJapaneseDataset();
  const levelExists = ds.levels.some(
    (l) => l.slug === levelSlug && l.courses.length > 0,
  );
  store.learner.targetLanguage = languageCode;
  store.learner.currentLevel = levelExists ? levelSlug : "foundation";
  saveStore();
}

export function setLearnerLevel(levelSlug: string) {
  const store = getStore();
  const ds = getJapaneseDataset();
  const level = ds.levels.find((l) => l.slug === levelSlug && l.courses.length > 0);
  if (level) {
    if (!store.learner.targetLanguage) store.learner.targetLanguage = "ja";
    store.learner.currentLevel = level.slug;
    saveStore();
  }
}

export function updateLearnerSettings(input: {
  displayName?: string;
  locale?: Locale;
}) {
  const store = getStore();
  if (input.displayName !== undefined && input.displayName.trim().length > 0) {
    store.learner.displayName = input.displayName.trim();
  }
  if (input.locale && isLocale(input.locale)) {
    store.learner.locale = input.locale;
  }
  saveStore();
}
