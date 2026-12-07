import type { LocalizedText, MasteryState } from "../learning/types";
import { isAtLeastMastery } from "../mastery/engine";

export interface CompetencySpec {
  id: string;
  domain: string;
  skills: string[];
  availability: "available" | "planned";
  examAligned: boolean;
  title: LocalizedText;
}

export type CompetencyStatus =
  | "planned"
  | "not_started"
  | "developing"
  | "secure"
  | "retained";

export interface CompetencyResult {
  spec: CompetencySpec;
  status: CompetencyStatus;
  totalItems: number;
  secureItems: number;
  retainedItems: number;
}

export type ReadinessState =
  | "not_ready"
  | "developing"
  | "assessment_ready"
  | "certification_ready";

export interface ReadinessResult {
  state: ReadinessState;
  prerequisiteMet: boolean;
  strengths: string[];
  gaps: Array<{
    code:
      | "prerequisite_unmet"
      | "competency_not_secure"
      | "competency_not_retained"
      | "competency_planned"
      | "assessment_not_taken"
      | "assessment_failed";
    competencyTitle?: LocalizedText;
  }>;
}

export function computeCompetencyProgress(
  spec: CompetencySpec,
  itemIdsBySkill: Map<string, string[]>,
  masteryMap: Map<string, MasteryState>,
  thresholds: { secureShare: number; retainedShare: number },
): CompetencyResult {
  if (spec.availability === "planned" || spec.skills.length === 0) {
    return {
      spec,
      status: "planned",
      totalItems: 0,
      secureItems: 0,
      retainedItems: 0,
    };
  }

  let totalItems = 0;
  let attemptedItems = 0;
  let secureItems = 0;
  let retainedItems = 0;

  for (const skill of spec.skills) {
    const itemIds = itemIdsBySkill.get(skill) ?? [];
    for (const itemId of itemIds) {
      totalItems++;
      const state = masteryMap.get(`${itemId}::${skill}`) ?? "not_started";
      if (state !== "not_started") attemptedItems++;
      if (isAtLeastMastery(state, "proficient")) secureItems++;
      if (state === "mastered") retainedItems++;
    }
  }

  let status: CompetencyStatus = "not_started";
  if (totalItems > 0 && retainedItems / totalItems >= thresholds.retainedShare) {
    status = "retained";
  } else if (totalItems > 0 && secureItems / totalItems >= thresholds.secureShare) {
    status = "secure";
  } else if (attemptedItems > 0) {
    status = "developing";
  }

  return {
    spec,
    status,
    totalItems,
    secureItems,
    retainedItems,
  };
}

export function assessReadiness(input: {
  prerequisiteMet: boolean;
  competencies: CompetencyResult[];
  lastAssessmentPassed: boolean | null;
}): ReadinessResult {
  const strengths: string[] = [];
  const gaps: ReadinessResult["gaps"] = [];

  if (!input.prerequisiteMet) {
    gaps.push({ code: "prerequisite_unmet" });
  }

  let allAvailableSecure = true;
  let hasPlanned = false;

  for (const comp of input.competencies) {
    if (comp.status === "planned") {
      hasPlanned = true;
      gaps.push({ code: "competency_planned", competencyTitle: comp.spec.title });
      continue;
    }
    if (comp.status === "secure" || comp.status === "retained") {
      strengths.push(comp.spec.id);
    } else {
      allAvailableSecure = false;
      gaps.push({ code: "competency_not_secure", competencyTitle: comp.spec.title });
    }
  }

  if (input.lastAssessmentPassed === null) {
    gaps.push({ code: "assessment_not_taken" });
  } else if (!input.lastAssessmentPassed) {
    gaps.push({ code: "assessment_failed" });
  }

  let state: ReadinessState = "not_ready";
  if (input.prerequisiteMet) {
    if (
      allAvailableSecure &&
      !hasPlanned &&
      input.lastAssessmentPassed === true
    ) {
      state = "certification_ready";
    } else if (allAvailableSecure) {
      state = "assessment_ready";
    } else if (
      input.competencies.some(
        (c) => c.status === "developing" || c.status === "secure" || c.status === "retained",
      )
    ) {
      state = "developing";
    }
  }

  return {
    state,
    prerequisiteMet: input.prerequisiteMet,
    strengths,
    gaps,
  };
}
