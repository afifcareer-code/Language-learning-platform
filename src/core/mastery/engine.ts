import type { AttemptOutcome, MasteryState } from "../learning/types";
import type { ReviewState } from "../review/scheduler";

export interface MasteryRecord {
  learnerId: string;
  contentItemId: string;
  skill: string;
  state: MasteryState;
  attempts: number;
  correct: number;
  consecutiveCorrect: number;
  lastAttemptAt: number | null;
}

export interface MasteryPolicy {
  practicingConsecutive: number;
  proficientConsecutive: number;
  proficientAccuracy: number;
  masteredConsecutive: number;
  masteredMinIntervalDays: number;
  overdueGraceMs: number;
}

export const DEFAULT_MASTERY_POLICY: MasteryPolicy = {
  practicingConsecutive: 1,
  proficientConsecutive: 2,
  proficientAccuracy: 0.75,
  masteredConsecutive: 4,
  masteredMinIntervalDays: 7,
  overdueGraceMs: 3 * 24 * 60 * 60 * 1000,
};

const MASTERY_RANK: Record<MasteryState, number> = {
  not_started: 0,
  needs_review: 1,
  learning: 2,
  practicing: 3,
  proficient: 4,
  mastered: 5,
};

export function masteryRank(state: MasteryState): number {
  return MASTERY_RANK[state];
}

export function isAtLeastMastery(state: MasteryState, target: MasteryState): boolean {
  if (state === "needs_review") return false;
  return MASTERY_RANK[state] >= MASTERY_RANK[target];
}

export function deriveMasteryState(
  record: Pick<MasteryRecord, "attempts" | "correct" | "consecutiveCorrect">,
  review: Pick<ReviewState, "intervalDays"> | null,
  policy: MasteryPolicy = DEFAULT_MASTERY_POLICY,
): MasteryState {
  if (record.attempts === 0) return "not_started";
  const accuracy = record.correct / record.attempts;

  if (
    record.consecutiveCorrect >= policy.masteredConsecutive &&
    (review?.intervalDays ?? 0) >= policy.masteredMinIntervalDays
  ) {
    return "mastered";
  }

  if (
    record.consecutiveCorrect >= policy.proficientConsecutive &&
    accuracy >= policy.proficientAccuracy
  ) {
    return "proficient";
  }

  if (record.consecutiveCorrect >= policy.practicingConsecutive) {
    return "practicing";
  }

  return "learning";
}

export function currentMasteryState(
  record: MasteryRecord | null,
  review: ReviewState | null,
  now: number = Date.now(),
  policy: MasteryPolicy = DEFAULT_MASTERY_POLICY,
): MasteryState {
  if (!record || record.attempts === 0) return "not_started";
  if (
    review &&
    (record.state === "proficient" || record.state === "mastered") &&
    now > review.dueAt + policy.overdueGraceMs
  ) {
    return "needs_review";
  }
  return record.state;
}

export function applyAttempt(
  previous: MasteryRecord | null,
  outcome: AttemptOutcome,
  review: ReviewState | null,
  identity: { learnerId: string; contentItemId: string; skill: string },
  policy: MasteryPolicy = DEFAULT_MASTERY_POLICY,
): MasteryRecord {
  const attempts = (previous?.attempts ?? 0) + 1;
  const correct = (previous?.correct ?? 0) + (outcome.correct ? 1 : 0);
  const consecutiveCorrect = outcome.correct
    ? (previous?.consecutiveCorrect ?? 0) + 1
    : 0;

  const state = deriveMasteryState(
    { attempts, correct, consecutiveCorrect },
    review,
    policy,
  );

  return {
    learnerId: identity.learnerId,
    contentItemId: identity.contentItemId,
    skill: identity.skill,
    state,
    attempts,
    correct,
    consecutiveCorrect,
    lastAttemptAt: outcome.timestamp,
  };
}
