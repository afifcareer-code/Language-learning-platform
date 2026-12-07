import type { ActivityDefinition, ActivityStatus } from "@/core/activities/engine";
import { deriveActivityStatus } from "@/core/activities/engine";
import type { ItemSkillPair } from "@/core/analytics/engine";
import {
  courseProgress,
  needsRemediation,
  readinessOfPairs,
  skillMastery,
} from "@/core/analytics/engine";
import type { Locale, MasteryState } from "@/core/learning/types";
import { currentMasteryState, isAtLeastMastery } from "@/core/mastery/engine";
import { recommendNext, type Recommendation } from "@/core/recommendation/engine";
import {
  getJapaneseDataset,
  JAPANESE_SKILLS,
  type CourseSpec,
  type KanaData,
  type KanjiData,
  type LessonSpec,
  type LevelSpec,
  type VocabularyData,
} from "@/languages/japanese/content";
import { pickLocalized } from "@/localization/translator";
import { getStore } from "@/server/db/store";

export interface LessonOverview {
  lesson: LessonSpec;
  activities: Array<{
    activity: ActivityDefinition;
    status: ActivityStatus;
  }>;
  readiness: { ready: number; total: number; ratio: number; isReady: boolean };
  completedActivities: number;
  totalActivities: number;
}

export interface LearningOverview {
  level: LevelSpec;
  courses: CourseSpec[];
  lessons: LessonOverview[];
  currentLesson: LessonOverview | null;
  nextActivity: ActivityDefinition | null;
  courseProgress: { completed: number; total: number; ratio: number };
  skillMastery: { demonstrated: number; total: number; ratio: number };
  learningReadiness: { ready: number; total: number; ratio: number; isReady: boolean };
  masteryBySkill: Array<{
    skillId: string;
    label: string;
    demonstrated: number;
    total: number;
    ratio: number;
  }>;
  weekStats: {
    attempts: number;
    accuracy: number | null;
  };
  dueReviewCount: number;
  weakItemCount: number;
  openConfusionCount: number;
  recommendations: Recommendation[];
  masteryMap: Map<string, MasteryState>;
}

export function getItemLabel(itemId: string, locale: Locale): string {
  const ds = getJapaneseDataset();
  const item = ds.itemsById.get(itemId);
  if (!item) return itemId;
  if (item.type === "ja.kana") return (item.data as unknown as KanaData).kana;
  if (item.type === "ja.kanji") return (item.data as unknown as KanjiData).character;
  if (item.type === "ja.vocabulary") {
    const v = item.data as unknown as VocabularyData;
    return v.kanji ? `${v.kanji} (${v.kana})` : v.kana;
  }
  if (item.type === "ja.sentence") {
    return String((item.data as Record<string, unknown>).text ?? itemId);
  }
  return pickLocalized((item.data as Record<string, unknown>).meaning as never, locale) || item.key;
}

export function getMasteryStateMap(now: number = Date.now()): Map<string, MasteryState> {
  const store = getStore();
  const map = new Map<string, MasteryState>();
  for (const [k, rec] of Object.entries(store.mastery)) {
    const review = store.reviewSchedule[k] ?? null;
    map.set(k, currentMasteryState(rec, review, now));
  }
  return map;
}

export function getLearningOverview(
  levelSlug: string,
  locale: Locale,
  now: number = Date.now(),
): LearningOverview {
  const ds = getJapaneseDataset();
  const store = getStore();
  const level =
    ds.levels.find((l) => l.slug === levelSlug) ?? ds.levels[0];
  const courses = ds.courses.filter((c) => level.courses.includes(c.slug));

  const masteryMap = getMasteryStateMap(now);
  const statusInputMap = new Map<string, { state: MasteryState; attempts: number }>();
  for (const [k, rec] of Object.entries(store.mastery)) {
    statusInputMap.set(k, {
      state: masteryMap.get(k) ?? rec.state,
      attempts: rec.attempts,
    });
  }

  const allStatuses: ActivityStatus[] = [];
  const levelPairs: ItemSkillPair[] = [];
  const pairsBySkill = new Map<string, ItemSkillPair[]>();
  const lessonOverviews: LessonOverview[] = [];

  for (const course of courses) {
    for (const lesson of course.lessons) {
      const acts = ds.activitiesByLesson.get(lesson.slug) ?? [];
      const lessonPairs: ItemSkillPair[] = [];
      const actEntries: LessonOverview["activities"] = [];

      for (const act of acts) {
        const status = deriveActivityStatus(
          act.itemIds,
          act.skill,
          statusInputMap,
          act.targetMastery,
        );
        allStatuses.push(status);
        actEntries.push({ activity: act, status });

        const list = pairsBySkill.get(act.skill) ?? [];
        for (const itemId of act.itemIds) {
          const pair = { contentItemId: itemId, skill: act.skill };
          lessonPairs.push(pair);
          levelPairs.push(pair);
          list.push(pair);
        }
        pairsBySkill.set(act.skill, list);
      }

      const readiness = readinessOfPairs(lessonPairs, masteryMap, 0.8);
      const completedActivities = actEntries.filter(
        (a) => a.status === "completed" || a.status === "outcome_achieved",
      ).length;

      lessonOverviews.push({
        lesson,
        activities: actEntries,
        readiness,
        completedActivities,
        totalActivities: actEntries.length,
      });
    }
  }

  // Current lesson: first lesson with incomplete readiness or incomplete activities
  const currentLesson =
    lessonOverviews.find(
      (l) =>
        l.completedActivities < l.totalActivities || !l.readiness.isReady,
    ) ??
    lessonOverviews[0] ??
    null;

  let nextActivity: ActivityDefinition | null = null;
  if (currentLesson) {
    const candidate =
      currentLesson.activities.find(
        (a) => a.status !== "completed" && a.status !== "outcome_achieved",
      ) ?? currentLesson.activities[0];
    nextActivity = candidate?.activity ?? null;
  }

  const skillMap = new Map(JAPANESE_SKILLS.map((s) => [s.id, s]));
  const masteryBySkill = Array.from(pairsBySkill.entries()).map(
    ([skillId, pairs]) => {
      const stat = skillMastery(pairs, masteryMap);
      const def = skillMap.get(skillId);
      return {
        skillId,
        label: def ? pickLocalized(def.label, locale) : skillId,
        ...stat,
      };
    },
  );

  // Due reviews
  const dueReviews = Object.values(store.reviewSchedule).filter(
    (r) => r.dueAt <= now,
  );
  const dueReviewSkill = dueReviews[0]?.skill;
  const dueSkillLabel = dueReviewSkill
    ? pickLocalized(skillMap.get(dueReviewSkill)?.label, locale) || dueReviewSkill
    : undefined;

  // Weak items: items attempted whose state is learning or needs_review, or last attempt incorrect
  const weakKeys = new Set<string>();
  const latestByPair = new Map<string, { correct: boolean; skill: string }>();
  for (const a of store.attempts) {
    latestByPair.set(`${a.contentItemId}::${a.skill}`, {
      correct: a.correct,
      skill: a.skill,
    });
  }
  let weakSkill: string | undefined;
  for (const [k, info] of latestByPair.entries()) {
    const state = masteryMap.get(k) ?? "not_started";
    if (!info.correct || (state !== "not_started" && !isAtLeastMastery(state, "proficient"))) {
      if (!info.correct) {
        weakKeys.add(k);
        if (!weakSkill) weakSkill = info.skill;
      }
    }
  }
  const weakSkillLabel = weakSkill
    ? pickLocalized(skillMap.get(weakSkill)?.label, locale) || weakSkill
    : undefined;

  // Confusion pairs
  const openConfusions = Object.values(store.confusionPairs)
    .filter(needsRemediation)
    .sort((a, b) => b.errors - a.errors);

  // Last 7 days
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  const recentAttempts = store.attempts.filter((a) => a.createdAt >= sevenDaysAgo);
  const weekAccuracy =
    recentAttempts.length > 0
      ? recentAttempts.filter((a) => a.correct).length / recentAttempts.length
      : null;

  const recommendations = recommendNext({
    dueReviewCount: dueReviews.length,
    dueReviewSkill: dueSkillLabel,
    confusionPairs: openConfusions.map((c) => ({
      id: c.id,
      itemAId: c.itemAId,
      itemBId: c.itemBId,
      labelA: getItemLabel(c.itemAId, locale),
      labelB: getItemLabel(c.itemBId, locale),
      errors: c.errors,
    })),
    weakItemCount: weakKeys.size,
    weakSkill: weakSkillLabel,
    nextActivity: nextActivity
      ? {
          id: nextActivity.id,
          title: nextActivity.text[locale].title,
          lessonSlug: nextActivity.lessonId,
        }
      : null,
  });

  return {
    level,
    courses,
    lessons: lessonOverviews,
    currentLesson,
    nextActivity,
    courseProgress: courseProgress(allStatuses),
    skillMastery: skillMastery(levelPairs, masteryMap),
    learningReadiness: currentLesson
      ? currentLesson.readiness
      : { ready: 0, total: 0, ratio: 0, isReady: false },
    masteryBySkill,
    weekStats: {
      attempts: recentAttempts.length,
      accuracy: weekAccuracy,
    },
    dueReviewCount: dueReviews.length,
    weakItemCount: weakKeys.size,
    openConfusionCount: openConfusions.length,
    recommendations,
    masteryMap,
  };
}
