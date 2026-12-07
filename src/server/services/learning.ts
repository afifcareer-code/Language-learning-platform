import crypto from "node:crypto";
import {
  recordConfusion,
  recordPairSuccess,
  canonicalPairKey,
} from "@/core/analytics/engine";
import type { Locale, MasteryState } from "@/core/learning/types";
import { applyAttempt, currentMasteryState } from "@/core/mastery/engine";
import { defaultScheduler } from "@/core/review/scheduler";
import {
  evaluateWritingAttempt,
  type Stroke,
  type WritingAnalysis,
} from "@/handwriting/engine";
import {
  checkTypedResponse,
  getJapaneseDataset,
  type KanaData,
  type KanjiData,
  type PassageData,
  type SentenceData,
  type SituationData,
  type VocabularyData,
} from "@/languages/japanese/content";
import { pickLocalized } from "@/localization/translator";
import { getStore, saveStore } from "@/server/db/store";

export type AttemptSubmission =
  | {
      kind: "choice";
      contentItemId: string;
      skill: string;
      mode: "practice" | "review" | "assessment";
      activityId?: string | null;
      practiceStage?: string | null;
      chosenItemId?: string;
      chosenOptionIndex?: number;
      locale: Locale;
    }
  | {
      kind: "typed";
      contentItemId: string;
      skill: string;
      mode: "practice" | "review" | "assessment";
      activityId?: string | null;
      practiceStage?: string | null;
      response: string;
      locale: Locale;
    }
  | {
      kind: "sentence";
      contentItemId: string;
      skill: string;
      mode: "practice" | "review" | "assessment";
      activityId?: string | null;
      practiceStage?: string | null;
      tokens: string[];
      locale: Locale;
    }
  | {
      kind: "writing";
      contentItemId: string;
      skill: string;
      mode: "practice" | "review" | "assessment";
      activityId?: string | null;
      practiceStage?: string | null;
      strokes: Stroke[];
      width: number;
      height: number;
      selfAssessment: "correct" | "incorrect";
      shapeScore?: number | null;
      locale: Locale;
    }
  | {
      kind: "text_writing";
      contentItemId: string;
      skill: string;
      mode: "practice" | "review" | "assessment";
      activityId?: string | null;
      practiceStage?: string | null;
      rating: "correct" | "partly" | "incorrect";
      locale: Locale;
    };

export interface AttemptResultFeedback {
  correct: boolean;
  score: number;
  expectedAnswer: string;
  confusedWithId?: string;
  beforeState: MasteryState;
  afterState: MasteryState;
  nextDueAt: number;
  writingAnalysis?: WritingAnalysis;
}

export function recordAttempt(input: AttemptSubmission): AttemptResultFeedback {
  const ds = getJapaneseDataset();
  const store = getStore();
  const now = Date.now();
  const item = ds.itemsById.get(input.contentItemId);
  if (!item) {
    throw new Error(`Unknown content item: ${input.contentItemId}`);
  }

  let correct = false;
  let score = 0;
  let expectedAnswer = "";
  let confusedWithId: string | undefined;
  let rawResponse: string | null = null;
  let writingAnalysis: WritingAnalysis | undefined;

  if (input.kind === "choice") {
    if (item.type === "ja.passage") {
      const p = item.data as unknown as PassageData;
      const chosenIdx = input.chosenOptionIndex ?? -1;
      correct = chosenIdx === p.answer;
      score = correct ? 1 : 0;
      expectedAnswer = p.comprehension[input.locale]?.options[p.answer] ?? "";
      rawResponse = String(chosenIdx);
    } else {
      const chosenId = input.chosenItemId ?? "";
      correct = chosenId === item.id;
      score = correct ? 1 : 0;
      rawResponse = chosenId;
      if (!correct && chosenId && ds.itemsById.has(chosenId)) {
        confusedWithId = chosenId;
      }
      if (item.type === "ja.kana") {
        expectedAnswer = (item.data as unknown as KanaData).kana;
      } else if (item.type === "ja.vocabulary") {
        const v = item.data as unknown as VocabularyData;
        expectedAnswer = pickLocalized(v.meaning, input.locale);
      } else if (item.type === "ja.kanji") {
        const k = item.data as unknown as KanjiData;
        if (input.skill === "ja.kanji.reading") {
          expectedAnswer = [...k.onyomi, ...k.kunyomi].join(" · ");
        } else {
          expectedAnswer = pickLocalized(k.meanings, input.locale);
        }
      } else if (item.type === "ja.sentence") {
        const s = item.data as unknown as SentenceData;
        expectedAnswer = pickLocalized(s.translation, input.locale);
      } else if (item.type === "ja.native") {
        const n = item.data as unknown as { translation: Record<Locale, string> };
        expectedAnswer = pickLocalized(n.translation, input.locale);
      }
    }
  } else if (input.kind === "typed") {
    const graded = checkTypedResponse(item, input.response);
    correct = graded.correct;
    score = correct ? 1 : 0;
    expectedAnswer = graded.expected;
    confusedWithId = graded.matchedOtherId;
    rawResponse = input.response;
  } else if (input.kind === "sentence") {
    const s = item.data as unknown as SentenceData;
    const expected = s.tokens.join("");
    const actual = input.tokens.join("");
    correct = actual === expected;
    score = correct ? 1 : 0;
    expectedAnswer = s.text;
    rawResponse = input.tokens.join(" ");
  } else if (input.kind === "writing") {
    let expectedStrokeCounts: number[] = [];
    if (item.type === "ja.kana") {
      const k = item.data as unknown as KanaData;
      expectedStrokeCounts = [k.strokeCount, ...(k.alternateStrokeCounts ?? [])];
      expectedAnswer = k.kana;
    } else if (item.type === "ja.kanji") {
      const k = item.data as unknown as KanjiData;
      expectedStrokeCounts = [k.strokeCount];
      expectedAnswer = k.character;
    }
    writingAnalysis = evaluateWritingAttempt({
      strokes: input.strokes,
      width: input.width,
      height: input.height,
      expectedStrokeCounts,
      selfAssessment: input.selfAssessment,
      shapeScore: input.shapeScore,
    });
    correct = input.selfAssessment === "correct" && input.strokes.length > 0;
    score = !correct
      ? 0
      : writingAnalysis.quality === "needs_improvement"
        ? 0.65
        : 1;
    rawResponse = JSON.stringify({
      strokesCount: input.strokes.length,
      quality: writingAnalysis.quality,
    });
  } else if (input.kind === "text_writing") {
    correct = input.rating === "correct" || input.rating === "partly";
    score = input.rating === "correct" ? 1 : input.rating === "partly" ? 0.65 : 0;
    rawResponse = input.rating;
    if (item.type === "ja.vocabulary") {
      const v = item.data as unknown as VocabularyData;
      expectedAnswer = v.kanji ? `${v.kanji} (${v.kana})` : v.kana;
    } else if (item.type === "ja.sentence") {
      expectedAnswer = (item.data as unknown as SentenceData).text;
    } else if (item.type === "ja.situation") {
      expectedAnswer = (item.data as unknown as SituationData).model;
    }
  }

  const pairKey = `${input.contentItemId}::${input.skill}`;
  const prevMastery = store.mastery[pairKey] ?? null;
  const prevReview = store.reviewSchedule[pairKey] ?? null;
  const beforeState = currentMasteryState(prevMastery, prevReview, now);

  const outcome = { correct, score, timestamp: now };
  const identity = {
    learnerId: store.learner.id,
    contentItemId: input.contentItemId,
    skill: input.skill,
  };

  const nextReview = defaultScheduler.next(prevReview, outcome, identity);
  const nextMastery = applyAttempt(prevMastery, outcome, nextReview, identity);

  store.reviewSchedule[pairKey] = nextReview;
  store.mastery[pairKey] = nextMastery;

  store.attempts.push({
    id: crypto.randomUUID(),
    learnerId: store.learner.id,
    contentItemId: input.contentItemId,
    skill: input.skill,
    mode: input.mode,
    activityId: input.activityId ?? null,
    practiceStage: input.practiceStage ?? null,
    correct,
    score,
    response: rawResponse,
    createdAt: now,
  });

  if (!correct && confusedWithId) {
    const [a, b] = canonicalPairKey(item.id, confusedWithId);
    const cpKey = `${store.learner.id}::${a}::${b}::${input.skill}`;
    store.confusionPairs[cpKey] = recordConfusion(
      store.confusionPairs[cpKey] ?? null,
      {
        learnerId: store.learner.id,
        itemAId: item.id,
        itemBId: confusedWithId,
        skill: input.skill,
      },
      now,
    );
  } else if (correct) {
    for (const [cpKey, pair] of Object.entries(store.confusionPairs)) {
      if (
        pair.skill === input.skill &&
        (pair.itemAId === item.id || pair.itemBId === item.id)
      ) {
        store.confusionPairs[cpKey] = recordPairSuccess(pair);
      }
    }
  }

  saveStore();

  return {
    correct,
    score,
    expectedAnswer,
    confusedWithId,
    beforeState,
    afterState: nextMastery.state,
    nextDueAt: nextReview.dueAt,
    writingAnalysis,
  };
}
