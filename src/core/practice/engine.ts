import type { ActivityType } from "../learning/types";

export interface PracticeStageRequirement {
  minAttempts: number;
  window: number;
  promoteAt: number;
  demoteBelow: number;
}

export interface PracticeStageSessionSpec {
  skill: string;
  type: ActivityType;
  itemType: string;
  dataEquals?: Record<string, string>;
  ownOptions?: boolean;
}

export interface PracticeStageSpec {
  id: string;
  focus: string;
  availability: "available" | "planned";
  requirement: PracticeStageRequirement;
  session?: PracticeStageSessionSpec;
}

export interface PracticeSkillSpec {
  id: string;
  capability: string;
  stages: PracticeStageSpec[];
}

export type StageStatus =
  | "planned"
  | "locked"
  | "current"
  | "passed"
  | "needs_work";

export type PracticeReason =
  | "start"
  | "continue"
  | "advance"
  | "regress"
  | "retry"
  | "mastered";

export interface StageAttempt {
  stageId: string;
  correct: boolean;
  score: number;
  createdAt: number;
}

export interface ComputedStage {
  spec: PracticeStageSpec;
  status: StageStatus;
  attempts: number;
  recentAccuracy: number | null;
  needsAttempts: number;
}

export interface PracticeSkillProgress {
  skillId: string;
  stages: ComputedStage[];
  recommendedStageId: string | null;
  reason: PracticeReason;
  weakStageId?: string;
}

export function computePracticeProgress(
  skill: PracticeSkillSpec,
  attempts: StageAttempt[],
): PracticeSkillProgress {
  const byStage = new Map<string, StageAttempt[]>();
  for (const a of attempts) {
    const list = byStage.get(a.stageId) ?? [];
    list.push(a);
    byStage.set(a.stageId, list);
  }

  const computed: ComputedStage[] = [];
  let unlocked = true;
  let recommendedStageId: string | null = null;
  let reason: PracticeReason = "start";
  let weakStageId: string | undefined;

  for (let i = 0; i < skill.stages.length; i++) {
    const spec = skill.stages[i];
    if (spec.availability === "planned") {
      computed.push({
        spec,
        status: "planned",
        attempts: 0,
        recentAccuracy: null,
        needsAttempts: 0,
      });
      continue;
    }

    const stageAttempts = (byStage.get(spec.id) ?? []).sort(
      (a, b) => b.createdAt - a.createdAt,
    );
    const windowAttempts = stageAttempts.slice(0, spec.requirement.window);
    const count = stageAttempts.length;
    const recentAccuracy =
      windowAttempts.length > 0
        ? windowAttempts.reduce((sum, a) => sum + (a.correct ? 1 : 0), 0) /
          windowAttempts.length
        : null;
    const needsAttempts = Math.max(0, spec.requirement.minAttempts - count);

    if (!unlocked) {
      computed.push({
        spec,
        status: "locked",
        attempts: count,
        recentAccuracy,
        needsAttempts,
      });
      continue;
    }

    const hasMin = count >= spec.requirement.minAttempts;
    const passed =
      hasMin &&
      recentAccuracy !== null &&
      recentAccuracy >= spec.requirement.promoteAt;
    const weak =
      hasMin &&
      recentAccuracy !== null &&
      recentAccuracy < spec.requirement.demoteBelow;

    if (passed) {
      computed.push({
        spec,
        status: "passed",
        attempts: count,
        recentAccuracy,
        needsAttempts: 0,
      });
    } else if (weak) {
      computed.push({
        spec,
        status: "needs_work",
        attempts: count,
        recentAccuracy,
        needsAttempts: 0,
      });
      if (!recommendedStageId) {
        recommendedStageId = spec.id;
        reason = i > 0 ? "regress" : "retry";
        weakStageId = spec.id;
      }
      unlocked = false;
    } else {
      computed.push({
        spec,
        status: "current",
        attempts: count,
        recentAccuracy,
        needsAttempts,
      });
      if (!recommendedStageId) {
        recommendedStageId = spec.id;
        reason = count > 0 ? "continue" : i > 0 ? "advance" : "start";
      }
      unlocked = false;
    }
  }

  if (!recommendedStageId) {
    const firstAvailable = computed.find((s) => s.spec.availability === "available");
    if (computed.some((s) => s.status === "passed") && firstAvailable) {
      reason = "mastered";
      recommendedStageId = computed.filter((s) => s.status === "passed").at(-1)?.spec.id ?? null;
    }
  }

  return {
    skillId: skill.id,
    stages: computed,
    recommendedStageId,
    reason,
    weakStageId,
  };
}
