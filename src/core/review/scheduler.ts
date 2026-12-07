import type { AttemptOutcome } from "../learning/types";

export interface ReviewState {
  learnerId: string;
  contentItemId: string;
  skill: string;
  stage: number;
  intervalDays: number;
  dueAt: number;
  lastReviewedAt: number | null;
  reviews: number;
  lapses: number;
}

export interface ReviewScheduler {
  next(
    previous: ReviewState | null,
    outcome: AttemptOutcome,
    identity: { learnerId: string; contentItemId: string; skill: string },
  ): ReviewState;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Leitner intervals: 10 minutes, then 1, 3, 7, 14, 30, 90 days.
export const LEITNER_INTERVAL_DAYS = [
  10 / (24 * 60),
  1,
  3,
  7,
  14,
  30,
  90,
] as const;

export class LeitnerScheduler implements ReviewScheduler {
  next(
    previous: ReviewState | null,
    outcome: AttemptOutcome,
    identity: { learnerId: string; contentItemId: string; skill: string },
  ): ReviewState {
    const now = outcome.timestamp;

    if (!previous) {
      const stage = outcome.correct ? 1 : 0;
      const intervalDays = LEITNER_INTERVAL_DAYS[stage];
      return {
        learnerId: identity.learnerId,
        contentItemId: identity.contentItemId,
        skill: identity.skill,
        stage,
        intervalDays,
        dueAt: now + Math.round(intervalDays * DAY_MS),
        lastReviewedAt: now,
        reviews: 1,
        lapses: outcome.correct ? 0 : 1,
      };
    }

    if (!outcome.correct) {
      const intervalDays = LEITNER_INTERVAL_DAYS[0];
      return {
        ...previous,
        stage: 0,
        intervalDays,
        dueAt: now + Math.round(intervalDays * DAY_MS),
        lastReviewedAt: now,
        reviews: previous.reviews + 1,
        lapses: previous.lapses + (previous.stage > 0 ? 1 : 0),
      };
    }

    // Correct on or after due date: advance one box.
    // Correct before due date: keep box and due date (anti-cramming).
    const isDue = now >= previous.dueAt;
    if (!isDue) {
      return {
        ...previous,
        lastReviewedAt: now,
        reviews: previous.reviews + 1,
      };
    }

    const nextStage = Math.min(previous.stage + 1, LEITNER_INTERVAL_DAYS.length - 1);
    const intervalDays = LEITNER_INTERVAL_DAYS[nextStage];
    return {
      ...previous,
      stage: nextStage,
      intervalDays,
      dueAt: now + Math.round(intervalDays * DAY_MS),
      lastReviewedAt: now,
      reviews: previous.reviews + 1,
    };
  }
}

export const defaultScheduler = new LeitnerScheduler();
