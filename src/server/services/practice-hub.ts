import {
  computePracticeProgress,
  type PracticeSkillProgress,
  type StageAttempt,
} from "@/core/practice/engine";
import { getJapaneseDataset } from "@/languages/japanese/content";
import { getStore } from "@/server/db/store";

export function getPracticeHubProgress(): PracticeSkillProgress[] {
  const ds = getJapaneseDataset();
  const store = getStore();

  return ds.practiceSkills.map((skillSpec) => {
    const attempts: StageAttempt[] = [];
    for (const a of store.attempts) {
      if (!a.practiceStage) continue;
      const [sId, stageId] = a.practiceStage.split(".");
      if (sId === skillSpec.id && stageId) {
        attempts.push({
          stageId,
          correct: a.correct,
          score: a.score,
          createdAt: a.createdAt,
        });
      }
    }
    return computePracticeProgress(skillSpec, attempts);
  });
}
