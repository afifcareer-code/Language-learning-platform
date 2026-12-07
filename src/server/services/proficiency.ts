import { isAtLeastMastery } from "@/core/mastery/engine";
import {
  assessReadiness,
  computeCompetencyProgress,
  type CompetencyResult,
  type ReadinessResult,
} from "@/core/proficiency/engine";
import { getJapaneseDataset } from "@/languages/japanese/content";
import { getStore, type AssessmentSectionResultRecord } from "@/server/db/store";
import { getMasteryStateMap } from "@/server/services/overview";

export interface ProficiencyOverview {
  level: string;
  frameworkLevel: string;
  prerequisiteLevel: string;
  prerequisiteMet: boolean;
  thresholds: {
    secureShare: number;
    retainedShare: number;
    prerequisiteShare: number;
    sectionPass: number;
    overallPass: number;
  };
  competencies: CompetencyResult[];
  readiness: ReadinessResult;
  assessmentSections: Array<{
    id: string;
    domain: string;
    skill: string;
    questionCount: number;
    timeLimitSeconds: number;
    result: AssessmentSectionResultRecord | null;
  }>;
  overallAssessment: {
    taken: boolean;
    correct: number;
    total: number;
    score: number;
    passed: boolean;
  };
}

export function getProficiencyOverview(levelSlug: string): ProficiencyOverview | null {
  const ds = getJapaneseDataset();
  const spec = ds.proficiencyLevels.get(levelSlug);
  if (!spec) return null;

  const store = getStore();
  const masteryMap = getMasteryStateMap();

  // Prerequisite check
  const prereqActs = ds.activities.filter((a) => {
    const l = ds.lessonsBySlug.get(a.lessonId);
    return (
      l?.levelSlug === spec.prerequisiteLevel &&
      spec.prerequisiteSkills.includes(a.skill)
    );
  });
  let prereqTotal = 0;
  let prereqSecure = 0;
  const seenPrereq = new Set<string>();
  for (const a of prereqActs) {
    for (const id of a.itemIds) {
      const k = `${id}::${a.skill}`;
      if (seenPrereq.has(k)) continue;
      seenPrereq.add(k);
      prereqTotal++;
      const state = masteryMap.get(k) ?? "not_started";
      if (isAtLeastMastery(state, "practicing")) prereqSecure++;
    }
  }
  const prerequisiteMet =
    prereqTotal > 0 && prereqSecure / prereqTotal >= spec.thresholds.prerequisiteShare;

  // Level items by skill
  const itemIdsBySkill = new Map<string, Set<string>>();
  for (const a of ds.activities) {
    const l = ds.lessonsBySlug.get(a.lessonId);
    if (l?.levelSlug !== levelSlug) continue;
    const set = itemIdsBySkill.get(a.skill) ?? new Set<string>();
    for (const id of a.itemIds) set.add(id);
    itemIdsBySkill.set(a.skill, set);
  }
  const skillItemArrays = new Map<string, string[]>();
  for (const [skill, set] of itemIdsBySkill.entries()) {
    skillItemArrays.set(skill, Array.from(set));
  }

  const competencies = spec.competencies.map((c) =>
    computeCompetencyProgress(c, skillItemArrays, masteryMap, spec.thresholds),
  );

  const assessmentSections = spec.assessment.sections.map((s) => ({
    ...s,
    result: store.assessmentSections[`${levelSlug}::${s.id}`] ?? null,
  }));

  const takenSections = assessmentSections.filter((s) => s.result !== null);
  const allTaken =
    takenSections.length === assessmentSections.length &&
    assessmentSections.length > 0;
  const totalCorrect = takenSections.reduce(
    (sum, s) => sum + (s.result?.correct ?? 0),
    0,
  );
  const totalQuestions = takenSections.reduce(
    (sum, s) => sum + (s.result?.total ?? 0),
    0,
  );
  const overallScore = totalQuestions > 0 ? totalCorrect / totalQuestions : 0;
  const overallPassed =
    allTaken &&
    overallScore >= spec.thresholds.overallPass &&
    takenSections.every((s) => s.result?.passed);

  const readiness = assessReadiness({
    prerequisiteMet,
    competencies,
    lastAssessmentPassed: allTaken ? overallPassed : null,
  });

  return {
    level: spec.level,
    frameworkLevel: spec.frameworkLevel,
    prerequisiteLevel: spec.prerequisiteLevel,
    prerequisiteMet,
    thresholds: spec.thresholds,
    competencies,
    readiness,
    assessmentSections,
    overallAssessment: {
      taken: allTaken,
      correct: totalCorrect,
      total: totalQuestions,
      score: overallScore,
      passed: overallPassed,
    },
  };
}
