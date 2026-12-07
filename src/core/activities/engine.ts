import type {
  ActivityType,
  EvaluationStrategy,
  LocalizedText,
  MasteryState,
} from "../learning/types";
import { isAtLeastMastery, masteryRank } from "../mastery/engine";

export type ActivityStatus =
  | "not_started"
  | "in_progress"
  | "completed"
  | "outcome_achieved";

export interface ActivityDefinition {
  id: string;
  lessonId: string;
  key: string;
  type: ActivityType;
  skill: string;
  difficulty: number;
  evaluation: EvaluationStrategy;
  successCriteria: string[];
  passScore: number;
  targetMastery: MasteryState;
  itemIds: string[];
  text: Record<"en" | "id", {
    title: string;
    objective: string;
    instruction: string;
    explanation: string;
  }>;
  sortOrder: number;
}

export function evaluationFor(type: ActivityType): EvaluationStrategy {
  switch (type) {
    case "writing":
    case "production":
      return "self_assessment_with_checks";
    case "recall":
    case "translation":
      return "typed_response";
    default:
      return "choice";
  }
}

export function activityGroup(type: ActivityType): "practice" | "apply" {
  switch (type) {
    case "writing":
    case "sentence_building":
    case "grammar_application":
    case "production":
    case "speaking":
    case "shadowing":
    case "translation":
      return "apply";
    default:
      return "practice";
  }
}

export function deriveActivityStatus(
  itemIds: string[],
  skill: string,
  masteryMap: Map<string, { state: MasteryState; attempts: number }>,
  targetMastery: MasteryState = "proficient",
): ActivityStatus {
  if (itemIds.length === 0) return "not_started";
  let attempted = 0;
  let achieved = 0;

  for (const itemId of itemIds) {
    const rec = masteryMap.get(`${itemId}::${skill}`);
    if (rec && rec.attempts > 0) {
      attempted++;
      if (isAtLeastMastery(rec.state, targetMastery)) {
        achieved++;
      }
    }
  }

  if (attempted === 0) return "not_started";
  if (achieved === itemIds.length) return "outcome_achieved";
  if (attempted === itemIds.length) return "completed";
  return "in_progress";
}

export interface SessionAttemptEntry {
  contentItemId: string;
  correct: boolean;
  score: number;
  beforeState: MasteryState;
  afterState: MasteryState;
  nextDueAt: number | null;
}

export interface SessionOutcome {
  total: number;
  correct: number;
  score: number;
  passed: boolean;
  passScore: number;
  improvedCount: number;
  declinedCount: number;
  nextReviewAt: number | null;
  toRevisitIds: string[];
}

export function summarizeSession(
  entries: SessionAttemptEntry[],
  passScore: number = 0.8,
): SessionOutcome {
  const total = entries.length;
  const correct = entries.filter((e) => e.correct).length;
  const score = total > 0 ? entries.reduce((s, e) => s + e.score, 0) / total : 0;
  const passed = total > 0 && score >= passScore;

  let improvedCount = 0;
  let declinedCount = 0;
  let nextReviewAt: number | null = null;
  const revisitSet = new Set<string>();

  for (const e of entries) {
    const before = masteryRank(e.beforeState);
    const after = masteryRank(e.afterState);
    if (after > before) improvedCount++;
    else if (after < before) declinedCount++;
    if (!e.correct) revisitSet.add(e.contentItemId);
    if (e.nextDueAt !== null && (nextReviewAt === null || e.nextDueAt < nextReviewAt)) {
      nextReviewAt = e.nextDueAt;
    }
  }

  return {
    total,
    correct,
    score,
    passed,
    passScore,
    improvedCount,
    declinedCount,
    nextReviewAt,
    toRevisitIds: Array.from(revisitSet),
  };
}

export function buildChoices<T extends { id: string }>(
  target: T,
  pool: T[],
  confusedIds: string[] = [],
  count: number = 4,
  getAnswerKey: (item: T) => string = (item) => item.id,
): T[] {
  const targetKey = getAnswerKey(target);
  const usedKeys = new Set<string>([targetKey]);
  const distractors: T[] = [];
  const byId = new Map(pool.map((item) => [item.id, item]));

  for (const cid of confusedIds) {
    if (distractors.length >= count - 1) break;
    const candidate = byId.get(cid);
    if (!candidate || candidate.id === target.id) continue;
    const key = getAnswerKey(candidate);
    if (usedKeys.has(key)) continue;
    usedKeys.add(key);
    distractors.push(candidate);
  }

  const remaining = pool.filter((item) => item.id !== target.id);
  for (const candidate of remaining) {
    if (distractors.length >= count - 1) break;
    const key = getAnswerKey(candidate);
    if (usedKeys.has(key)) continue;
    usedKeys.add(key);
    distractors.push(candidate);
  }

  const choices = [target, ...distractors];
  // Deterministic-ish shuffle using target id + length, or Fisher-Yates
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return choices;
}

export type { LocalizedText };
