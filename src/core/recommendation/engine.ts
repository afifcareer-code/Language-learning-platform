export type RecommendationReason =
  | "due_for_review"
  | "confused_pair"
  | "recent_mistakes"
  | "next_in_curriculum";

export interface Recommendation {
  id: string;
  kind: "review" | "confusion" | "weak" | "activity";
  reason: RecommendationReason;
  skill?: string;
  count?: number;
  pairA?: string;
  pairB?: string;
  activityId?: string;
  activityTitle?: string;
  href: string;
}

export function recommendNext(input: {
  dueReviewCount: number;
  dueReviewSkill?: string;
  confusionPairs: Array<{
    id: string;
    itemAId: string;
    itemBId: string;
    labelA: string;
    labelB: string;
    errors: number;
  }>;
  weakItemCount: number;
  weakSkill?: string;
  nextActivity?: { id: string; title: string; lessonSlug: string } | null;
}): Recommendation[] {
  const recs: Recommendation[] = [];

  if (input.dueReviewCount > 0) {
    recs.push({
      id: "review",
      kind: "review",
      reason: "due_for_review",
      count: input.dueReviewCount,
      skill: input.dueReviewSkill,
      href: "/practice/session?kind=review",
    });
  }

  for (const pair of input.confusionPairs.slice(0, 2)) {
    recs.push({
      id: `confusion-${pair.id}`,
      kind: "confusion",
      reason: "confused_pair",
      count: pair.errors,
      pairA: pair.labelA,
      pairB: pair.labelB,
      href: `/practice/session?kind=confusion&a=${encodeURIComponent(pair.itemAId)}&b=${encodeURIComponent(pair.itemBId)}`,
    });
  }

  if (input.weakItemCount > 0) {
    recs.push({
      id: "weak",
      kind: "weak",
      reason: "recent_mistakes",
      count: input.weakItemCount,
      skill: input.weakSkill,
      href: "/practice/session?kind=weak",
    });
  }

  if (input.nextActivity) {
    recs.push({
      id: `activity-${input.nextActivity.id}`,
      kind: "activity",
      reason: "next_in_curriculum",
      activityId: input.nextActivity.id,
      activityTitle: input.nextActivity.title,
      href: `/activities/${encodeURIComponent(input.nextActivity.id)}`,
    });
  }

  return recs;
}
