import type { MasteryState } from "../learning/types";
import type { ActivityStatus } from "../activities/engine";
import { isAtLeastMastery } from "../mastery/engine";

export interface ItemSkillPair {
  contentItemId: string;
  skill: string;
}

export function courseProgress(statuses: ActivityStatus[]): {
  completed: number;
  total: number;
  ratio: number;
} {
  const total = statuses.length;
  const completed = statuses.filter(
    (s) => s === "completed" || s === "outcome_achieved",
  ).length;
  return { completed, total, ratio: total > 0 ? completed / total : 0 };
}

export function skillMastery(
  pairs: ItemSkillPair[],
  masteryMap: Map<string, MasteryState>,
): { demonstrated: number; total: number; ratio: number } {
  const seen = new Set<string>();
  let total = 0;
  let demonstrated = 0;

  for (const pair of pairs) {
    const k = `${pair.contentItemId}::${pair.skill}`;
    if (seen.has(k)) continue;
    seen.add(k);
    total++;
    const state = masteryMap.get(k) ?? "not_started";
    if (isAtLeastMastery(state, "proficient")) {
      demonstrated++;
    }
  }

  return { demonstrated, total, ratio: total > 0 ? demonstrated / total : 0 };
}

export function readinessOfPairs(
  pairs: ItemSkillPair[],
  masteryMap: Map<string, MasteryState>,
  threshold: number = 0.8,
): { ready: number; total: number; ratio: number; isReady: boolean } {
  const seen = new Set<string>();
  let total = 0;
  let ready = 0;

  for (const pair of pairs) {
    const k = `${pair.contentItemId}::${pair.skill}`;
    if (seen.has(k)) continue;
    seen.add(k);
    total++;
    const state = masteryMap.get(k) ?? "not_started";
    if (isAtLeastMastery(state, "practicing")) {
      ready++;
    }
  }

  const ratio = total > 0 ? ready / total : 0;
  return { ready, total, ratio, isReady: total > 0 && ratio >= threshold };
}

export function masteryDistribution(
  states: MasteryState[],
): Record<MasteryState, number> {
  const dist: Record<MasteryState, number> = {
    not_started: 0,
    learning: 0,
    practicing: 0,
    proficient: 0,
    mastered: 0,
    needs_review: 0,
  };
  for (const s of states) {
    dist[s] = (dist[s] ?? 0) + 1;
  }
  return dist;
}

export interface ConfusionPairRecord {
  id: string;
  learnerId: string;
  itemAId: string;
  itemBId: string;
  skill: string;
  errors: number;
  successes: number;
  status: "open" | "improving" | "resolved";
  lastConfusedAt: number;
}

export function canonicalPairKey(a: string, b: string): [string, string] {
  return a <= b ? [a, b] : [b, a];
}

export function recordConfusion(
  existing: ConfusionPairRecord | null,
  identity: { learnerId: string; itemAId: string; itemBId: string; skill: string },
  timestamp: number,
): ConfusionPairRecord {
  const [itemAId, itemBId] = canonicalPairKey(identity.itemAId, identity.itemBId);
  const errors = (existing?.errors ?? 0) + 1;
  const successes = existing?.successes ?? 0;
  const status = errors >= 2 ? "open" : existing?.status ?? "improving";
  return {
    id: existing?.id ?? `${identity.learnerId}::${itemAId}::${itemBId}::${identity.skill}`,
    learnerId: identity.learnerId,
    itemAId,
    itemBId,
    skill: identity.skill,
    errors,
    successes,
    status,
    lastConfusedAt: timestamp,
  };
}

export function recordPairSuccess(existing: ConfusionPairRecord): ConfusionPairRecord {
  const successes = existing.successes + 1;
  const status =
    successes >= 4 ? "resolved" : successes >= 2 ? "improving" : existing.status;
  return { ...existing, successes, status };
}

export function needsRemediation(pair: ConfusionPairRecord): boolean {
  return pair.errors >= 2 && pair.status !== "resolved";
}
