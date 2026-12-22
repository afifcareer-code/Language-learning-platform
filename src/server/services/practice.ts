import { buildChoices } from "@/core/activities/engine";
import type {
  ActivityType,
  ContentItem,
  Locale,
  MasteryState,
} from "@/core/learning/types";
import { guidanceForMastery, type GuidanceStage } from "@/handwriting/engine";
import {
  getJapaneseDataset,
  JAPANESE_SKILLS,
  resolveAudioUrl,
  type KanaData,
  type KanjiData,
  type NativeSentenceData,
  type PassageData,
  type SentenceData,
  type SituationData,
  type VocabularyData,
} from "@/languages/japanese/content";
import { createTranslator, pickLocalized } from "@/localization/translator";
import { getStore } from "@/server/db/store";
import { getMasteryStateMap } from "@/server/services/overview";

export interface PracticeChoiceOption {
  id: string;
  label: string;
  sublabel?: string;
}

export interface PracticeExercise {
  contentItemId: string;
  itemType: string;
  skill: string;
  type: ActivityType;
  prompt: string;
  subprompt?: string;
  displayText?: string;
  romajiHint?: string;
  audioUrl: string | null;
  speechText: string | null;
  choices?: PracticeChoiceOption[];
  correctOptionIndex?: number;
  passageLines?: Array<{ speaker?: string; text: string }>;
  passageGloss?: string;
  passageCredit?: PassageData["credit"];
  nativeAttribution?: NativeSentenceData["source"];
  sentenceTokens?: string[];
  guidanceStage?: GuidanceStage;
  expectedStrokeCount?: number;
  kanjiStrokes?: string[];
  modelAnswer?: string;
  isFreeWriting?: boolean;
  masteryState: MasteryState;
}

export interface IntroductionCard {
  id: string;
  character: string;
  reading: string;
  meaning?: string;
  speechText: string;
  audioUrl: string | null;
}

export interface PracticeSessionPayload {
  kind: "activity" | "review" | "weak" | "confusion" | "stage" | "assessment";
  mode: "practice" | "review" | "assessment";
  title: string;
  objective: string;
  instruction: string;
  explanation?: string;
  skillLabel: string;
  passScore: number;
  activityId?: string;
  lessonSlug?: string;
  practiceStage?: string;
  assessmentMeta?: {
    level: string;
    sectionId: string;
    timeLimitSeconds: number;
    novelCount: number;
  };
  introductions: IntroductionCard[];
  exercises: PracticeExercise[];
}

function buildConfusedMap(): Map<string, string[]> {
  const ds = getJapaneseDataset();
  const store = getStore();
  const map = new Map<string, string[]>();

  function link(a: string, b: string) {
    const la = map.get(a) ?? [];
    if (!la.includes(b)) la.push(b);
    map.set(a, la);
    const lb = map.get(b) ?? [];
    if (!lb.includes(a)) lb.push(a);
    map.set(b, lb);
  }

  for (const pair of Object.values(store.confusionPairs)) {
    link(pair.itemAId, pair.itemBId);
  }
  for (const [a, b] of ds.confusionPairs) {
    link(a, b);
  }
  return map;
}

function makeExercise(
  item: ContentItem,
  skill: string,
  type: ActivityType,
  locale: Locale,
  pool: ContentItem[],
  confusedMap: Map<string, string[]>,
  masteryMap: Map<string, MasteryState>,
): PracticeExercise {
  const ds = getJapaneseDataset();
  const t = createTranslator(locale);
  const state = masteryMap.get(`${item.id}::${skill}`) ?? "not_started";
  const confused = confusedMap.get(item.id) ?? [];

  if (item.type === "ja.kana") {
    const d = item.data as unknown as KanaData;
    const audioUrl = resolveAudioUrl(d.speechText, ds.audioFiles);
    if (type === "recognition") {
      const sameScriptPool = pool.filter(
        (p) =>
          p.type === "ja.kana" &&
          (p.data as unknown as KanaData).script === d.script,
      );
      const choices = buildChoices(
        item,
        sameScriptPool.length >= 4
          ? sameScriptPool
          : (ds.itemsByType.get("ja.kana") ?? []).filter(
              (p) => (p.data as unknown as KanaData).script === d.script,
            ),
        confused,
        4,
        (c) => (c.data as unknown as KanaData).romaji,
      );
      return {
        contentItemId: item.id,
        itemType: item.type,
        skill,
        type,
        prompt: t.t("practice.recognition.audioQuestion"),
        audioUrl,
        speechText: d.speechText,
        displayText: d.kana,
        choices: choices.map((c) => ({
          id: c.id,
          label: (c.data as unknown as KanaData).kana,
        })),
        masteryState: state,
      };
    }

    if (type === "recall") {
      return {
        contentItemId: item.id,
        itemType: item.type,
        skill,
        type,
        prompt: t.t("practice.recall.label"),
        displayText: d.kana,
        audioUrl,
        speechText: d.speechText,
        masteryState: state,
      };
    }

    return {
      contentItemId: item.id,
      itemType: item.type,
      skill,
      type: "writing",
      prompt: t.t("practice.writing.writeFor", { script: d.script }),
      displayText: d.kana,
      romajiHint: d.romaji,
      audioUrl,
      speechText: d.speechText,
      guidanceStage: guidanceForMastery(state),
      expectedStrokeCount: d.strokeCount,
      masteryState: state,
    };
  }

  if (item.type === "ja.vocabulary") {
    const v = item.data as unknown as VocabularyData;
    const audioUrl = resolveAudioUrl(v.kana, ds.audioFiles);
    const samePool =
      pool.filter((p) => p.type === "ja.vocabulary").length >= 4
        ? pool.filter((p) => p.type === "ja.vocabulary")
        : (ds.itemsByType.get("ja.vocabulary") ?? []);

    if (type === "production") {
      return {
        contentItemId: item.id,
        itemType: item.type,
        skill,
        type: "production",
        prompt: t.t("practice.textWriting.instruction.word"),
        displayText: pickLocalized(v.meaning, locale),
        subprompt: v.romaji,
        modelAnswer: v.kanji ? `${v.kanji} (${v.kana})` : v.kana,
        audioUrl,
        speechText: v.kana,
        masteryState: state,
      };
    }

    if (type === "recall") {
      return {
        contentItemId: item.id,
        itemType: item.type,
        skill,
        type: "recall",
        prompt: pickLocalized(v.meaning, locale),
        subprompt: v.partOfSpeech,
        audioUrl,
        speechText: v.kana,
        masteryState: state,
      };
    }

    const choices = buildChoices(
      item,
      samePool,
      confused,
      4,
      (c) => pickLocalized((c.data as unknown as VocabularyData).meaning, locale),
    );
    return {
      contentItemId: item.id,
      itemType: item.type,
      skill,
      type,
      prompt:
        type === "listening"
          ? t.t("practice.recognition.audioQuestionMeaning")
          : t.t("practice.recognition.meaningPrompt"),
      displayText: v.kanji ? `${v.kanji}` : v.kana,
      subprompt: v.kanji ? v.kana : undefined,
      audioUrl,
      speechText: v.kana,
      choices: choices.map((c) => ({
        id: c.id,
        label: pickLocalized((c.data as unknown as VocabularyData).meaning, locale),
      })),
      masteryState: state,
    };
  }

  if (item.type === "ja.kanji") {
    const k = item.data as unknown as KanjiData;
    const kanjiPool =
      pool.filter((p) => p.type === "ja.kanji").length >= 4
        ? pool.filter((p) => p.type === "ja.kanji")
        : (ds.itemsByType.get("ja.kanji") ?? []);

    if (type === "writing") {
      return {
        contentItemId: item.id,
        itemType: item.type,
        skill,
        type: "writing",
        prompt: t.t("practice.writing.kanjiInstruction"),
        displayText: k.character,
        subprompt: pickLocalized(k.meanings, locale),
        romajiHint: [...k.onyomi, ...k.kunyomi].join(" · "),
        audioUrl: null,
        speechText: k.kunyomi[0]?.replace(/[()]/g, "") ?? k.onyomi[0] ?? null,
        guidanceStage: guidanceForMastery(state),
        expectedStrokeCount: k.strokeCount,
        kanjiStrokes: k.strokes,
        masteryState: state,
      };
    }

    const isReading = skill === "ja.kanji.reading";
    const choices = buildChoices(
      item,
      kanjiPool,
      confused,
      4,
      (c) => {
        const kd = c.data as unknown as KanjiData;
        return isReading
          ? [...kd.onyomi, ...kd.kunyomi].join(" · ")
          : pickLocalized(kd.meanings, locale);
      },
    );
    return {
      contentItemId: item.id,
      itemType: item.type,
      skill,
      type: "recognition",
      prompt: isReading
        ? t.t("practice.recognition.readingPrompt")
        : t.t("practice.recognition.meaningPrompt"),
      displayText: k.character,
      subprompt: isReading ? pickLocalized(k.meanings, locale) : undefined,
      audioUrl: null,
      speechText: null,
      choices: choices.map((c) => {
        const kd = c.data as unknown as KanjiData;
        return {
          id: c.id,
          label: isReading
            ? [...kd.onyomi, ...kd.kunyomi].join(" · ")
            : pickLocalized(kd.meanings, locale),
        };
      }),
      masteryState: state,
    };
  }

  if (item.type === "ja.sentence") {
    const s = item.data as unknown as SentenceData;
    const audioUrl = resolveAudioUrl(s.text, ds.audioFiles);

    if (type === "sentence_building") {
      const shuffled = [...s.tokens];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      if (shuffled.join("") === s.tokens.join("") && shuffled.length > 1) {
        [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
      }
      return {
        contentItemId: item.id,
        itemType: item.type,
        skill,
        type: "sentence_building",
        prompt: t.t("practice.sentence.instruction"),
        displayText: pickLocalized(s.translation, locale),
        sentenceTokens: shuffled,
        audioUrl,
        speechText: s.text,
        masteryState: state,
      };
    }

    if (type === "production") {
      return {
        contentItemId: item.id,
        itemType: item.type,
        skill,
        type: "production",
        prompt: t.t("practice.textWriting.instruction.sentence"),
        displayText: pickLocalized(s.translation, locale),
        subprompt: s.romaji,
        modelAnswer: s.text,
        audioUrl,
        speechText: s.text,
        masteryState: state,
      };
    }

    const sentPool =
      pool.filter((p) => p.type === "ja.sentence").length >= 4
        ? pool.filter((p) => p.type === "ja.sentence")
        : (ds.itemsByType.get("ja.sentence") ?? []);
    const choices = buildChoices(
      item,
      sentPool,
      confused,
      4,
      (c) => pickLocalized((c.data as unknown as SentenceData).translation, locale),
    );
    return {
      contentItemId: item.id,
      itemType: item.type,
      skill,
      type,
      prompt:
        type === "listening"
          ? t.t("practice.recognition.audioQuestionMeaning")
          : t.t("practice.recognition.meaningPrompt"),
      displayText: s.text,
      audioUrl,
      speechText: s.text,
      choices: choices.map((c) => ({
        id: c.id,
        label: pickLocalized((c.data as unknown as SentenceData).translation, locale),
      })),
      masteryState: state,
    };
  }

  if (item.type === "ja.native") {
    const n = item.data as unknown as NativeSentenceData;
    const audioUrl = resolveAudioUrl(n.text, ds.audioFiles);
    const nativePool = ds.itemsByType.get("ja.native") ?? [];
    const choices = buildChoices(
      item,
      nativePool,
      confused,
      4,
      (c) => pickLocalized((c.data as unknown as NativeSentenceData).translation, locale),
    );
    return {
      contentItemId: item.id,
      itemType: item.type,
      skill,
      type,
      prompt:
        type === "listening"
          ? t.t("practice.recognition.audioQuestionMeaning")
          : t.t("practice.recognition.meaningPrompt"),
      displayText: n.text,
      audioUrl,
      speechText: n.text,
      nativeAttribution: n.source,
      choices: choices.map((c) => ({
        id: c.id,
        label: pickLocalized((c.data as unknown as NativeSentenceData).translation, locale),
      })),
      masteryState: state,
    };
  }

  if (item.type === "ja.passage") {
    const p = item.data as unknown as PassageData;
    const comp = p.comprehension[locale] ?? p.comprehension.en;
    const fullText = p.lines.map((l) => l.text).join(" ");
    const audioUrl = resolveAudioUrl(fullText, ds.audioFiles);
    return {
      contentItemId: item.id,
      itemType: item.type,
      skill,
      type,
      prompt: comp.question,
      passageLines: p.lines,
      passageGloss: comp.gloss,
      passageCredit: p.credit,
      audioUrl,
      speechText: fullText,
      choices: comp.options.map((opt, idx) => ({
        id: String(idx),
        label: opt,
      })),
      correctOptionIndex: p.answer,
      masteryState: state,
    };
  }

  // Situation writing
  const sit = item.data as unknown as SituationData;
  return {
    contentItemId: item.id,
    itemType: item.type,
    skill,
    type: "production",
    prompt:
      sit.kind === "free"
        ? t.t("practice.textWriting.instruction.free")
        : t.t("practice.textWriting.instruction.context"),
    displayText: pickLocalized(sit.prompt, locale),
    modelAnswer: sit.model,
    subprompt: sit.romaji,
    isFreeWriting: sit.kind === "free",
    audioUrl: resolveAudioUrl(sit.model, ds.audioFiles),
    speechText: sit.model,
    masteryState: state,
  };
}

export function buildActivitySession(
  activityId: string,
  locale: Locale,
): PracticeSessionPayload | null {
  const ds = getJapaneseDataset();
  const act = ds.activitiesById.get(activityId);
  if (!act) return null;

  const store = getStore();
  const masteryMap = getMasteryStateMap();
  const confusedMap = buildConfusedMap();
  const skillDef = JAPANESE_SKILLS.find((s) => s.id === act.skill);
  const items = act.itemIds
    .map((id) => ds.itemsById.get(id))
    .filter((x): x is ContentItem => Boolean(x));

  // Introduction cards for unpracticed kana or kanji in curriculum practice mode
  const attemptedItems = new Set(store.attempts.map((a) => a.contentItemId));
  const introductions: IntroductionCard[] = [];
  for (const item of items) {
    if (attemptedItems.has(item.id)) continue;
    if (item.type === "ja.kana") {
      const k = item.data as unknown as KanaData;
      introductions.push({
        id: item.id,
        character: k.kana,
        reading: k.romaji,
        speechText: k.speechText,
        audioUrl: resolveAudioUrl(k.speechText, ds.audioFiles),
      });
    } else if (item.type === "ja.kanji") {
      const k = item.data as unknown as KanjiData;
      introductions.push({
        id: item.id,
        character: k.character,
        reading: [...k.onyomi, ...k.kunyomi].join(" · "),
        meaning: pickLocalized(k.meanings, locale),
        speechText: k.kunyomi[0]?.replace(/[()]/g, "") ?? k.onyomi[0] ?? "",
        audioUrl: null,
      });
    }
  }

  return {
    kind: "activity",
    mode: "practice",
    title: act.text[locale].title,
    objective: act.text[locale].objective,
    instruction: act.text[locale].instruction,
    explanation: act.text[locale].explanation,
    skillLabel: skillDef ? pickLocalized(skillDef.label, locale) : act.skill,
    passScore: act.passScore,
    activityId: act.id,
    lessonSlug: act.lessonId,
    introductions,
    exercises: items.map((item) =>
      makeExercise(item, act.skill, act.type, locale, items, confusedMap, masteryMap),
    ),
  };
}

export function buildSpecialSession(
  params: {
    kind: "review" | "weak" | "confusion" | "stage" | "assessment";
    a?: string;
    b?: string;
    practiceSkill?: string;
    stage?: string;
    level?: string;
    section?: string;
  },
  locale: Locale,
): PracticeSessionPayload | null {
  const ds = getJapaneseDataset();
  const store = getStore();
  const t = createTranslator(locale);
  const masteryMap = getMasteryStateMap();
  const confusedMap = buildConfusedMap();
  const now = Date.now();

  if (params.kind === "review") {
    const due = Object.values(store.reviewSchedule)
      .filter((r) => r.dueAt <= now)
      .sort((a, b) => a.dueAt - b.dueAt)
      .slice(0, 12);

    const exercises: PracticeExercise[] = [];
    for (const r of due) {
      const item = ds.itemsById.get(r.contentItemId);
      if (!item) continue;
      const type: ActivityType =
        r.skill.endsWith(".writing")
          ? item.type === "ja.kana" || item.type === "ja.kanji"
            ? "writing"
            : "production"
          : r.skill.endsWith(".reading") && item.type === "ja.kana"
            ? "recall"
            : r.skill === "ja.vocab.recall"
              ? "recall"
              : r.skill === "ja.grammar.sentence"
                ? "sentence_building"
                : r.skill.includes("listening")
                  ? "listening"
                  : "recognition";
      exercises.push(
        makeExercise(
          item,
          r.skill,
          type,
          locale,
          ds.itemsByType.get(item.type) ?? [],
          confusedMap,
          masteryMap,
        ),
      );
    }

    return {
      kind: "review",
      mode: "review",
      title: t.t("practice.sessions.review"),
      objective: t.t("practice.sessions.objectives.review"),
      instruction: t.t("review.description"),
      skillLabel: t.t("review.title"),
      passScore: 0.8,
      introductions: [],
      exercises,
    };
  }

  if (params.kind === "weak") {
    const seen = new Set<string>();
    const pairs: Array<{ item: ContentItem; skill: string }> = [];
    const reversed = [...store.attempts].reverse();
    for (const a of reversed) {
      if (a.correct) continue;
      const k = `${a.contentItemId}::${a.skill}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const item = ds.itemsById.get(a.contentItemId);
      if (item) pairs.push({ item, skill: a.skill });
      if (pairs.length >= 10) break;
    }

    return {
      kind: "weak",
      mode: "practice",
      title: t.t("practice.sessions.weak"),
      objective: t.t("practice.sessions.objectives.weak"),
      instruction: t.t("practice.sessions.objectives.weak"),
      skillLabel: t.t("practice.weakItems"),
      passScore: 0.8,
      introductions: [],
      exercises: pairs.map(({ item, skill }) =>
        makeExercise(
          item,
          skill,
          item.type === "ja.kana" && skill === "ja.kana.reading"
            ? "recall"
            : skill === "ja.grammar.sentence"
              ? "sentence_building"
              : "recognition",
          locale,
          ds.itemsByType.get(item.type) ?? [],
          confusedMap,
          masteryMap,
        ),
      ),
    };
  }

  if (params.kind === "confusion" && params.a && params.b) {
    const itemA = ds.itemsById.get(params.a);
    const itemB = ds.itemsById.get(params.b);
    if (!itemA || !itemB) return null;

    const labelA =
      itemA.type === "ja.kana"
        ? (itemA.data as unknown as KanaData).kana
        : itemA.key;
    const labelB =
      itemB.type === "ja.kana"
        ? (itemB.data as unknown as KanaData).kana
        : itemB.key;

    const pool = ds.itemsByType.get(itemA.type) ?? [itemA, itemB];
    const sequence = [itemA, itemB, itemA, itemB, itemA, itemB];

    return {
      kind: "confusion",
      mode: "practice",
      title: t.t("practice.sessions.confusion", { a: labelA, b: labelB }),
      objective: t.t("practice.sessions.objectives.confusion", {
        a: labelA,
        b: labelB,
      }),
      instruction: t.t("practice.recognition.audioPrompt"),
      skillLabel: t.t("practice.confusionPairs"),
      passScore: 0.8,
      introductions: [],
      exercises: sequence.map((item) =>
        makeExercise(
          item,
          item.type === "ja.kana" ? "ja.kana.recognition" : "ja.vocab.recognition",
          "recognition",
          locale,
          pool,
          confusedMap,
          masteryMap,
        ),
      ),
    };
  }

  if (params.kind === "stage" && params.practiceSkill && params.stage) {
    const skillSpec = ds.practiceSkills.find((s) => s.id === params.practiceSkill);
    const stageSpec = skillSpec?.stages.find((st) => st.id === params.stage);
    if (!skillSpec || !stageSpec || stageSpec.availability === "planned" || !stageSpec.session) {
      return null;
    }

    const sessionSpec = stageSpec.session;
    let pool = ds.itemsByType.get(sessionSpec.itemType) ?? [];
    if (sessionSpec.dataEquals) {
      pool = pool.filter((item) =>
        Object.entries(sessionSpec.dataEquals!).every(
          ([k, v]) => String((item.data as Record<string, unknown>)[k] ?? "") === v,
        ),
      );
    }

    const selected = [...pool]
      .sort(() => Math.random() - 0.5)
      .slice(0, 6);

    const skillName = t.t(`practice.skills.${skillSpec.id}`);
    const focusName = t.t(`practice.focus.${stageSpec.focus}`);

    return {
      kind: "stage",
      mode: "practice",
      title: t.t("practice.sessions.stage", {
        skill: skillName,
        focus: focusName,
      }),
      objective: t.t("practice.sessions.objectives.stage", {
        skill: skillName,
        focus: focusName,
      }),
      instruction: t.t("practice.sessions.objectives.stage", {
        skill: skillName,
        focus: focusName,
      }),
      skillLabel: skillName,
      passScore: stageSpec.requirement.promoteAt,
      practiceStage: `${skillSpec.id}.${stageSpec.id}`,
      introductions: [],
      exercises: selected.map((item) =>
        makeExercise(
          item,
          sessionSpec.skill,
          sessionSpec.type,
          locale,
          pool,
          confusedMap,
          masteryMap,
        ),
      ),
    };
  }

  if (params.kind === "assessment" && params.level && params.section) {
    const profSpec = ds.proficiencyLevels.get(params.level);
    const sec = profSpec?.assessment.sections.find((s) => s.id === params.section);
    if (!profSpec || !sec) return null;

    // Pick items belonging to this level, prioritizing least-practiced
    const levelActs = ds.activities.filter((act) => {
      const lesson = ds.lessonsBySlug.get(act.lessonId);
      return lesson?.levelSlug === params.level && act.skill === sec.skill;
    });
    const candidateIds = new Set<string>();
    for (const a of levelActs) {
      for (const id of a.itemIds) candidateIds.add(id);
    }
    const candidates = Array.from(candidateIds)
      .map((id) => ds.itemsById.get(id))
      .filter((x): x is ContentItem => Boolean(x));

    const attemptCounts = new Map<string, number>();
    for (const a of store.attempts) {
      if (a.skill === sec.skill) {
        attemptCounts.set(
          a.contentItemId,
          (attemptCounts.get(a.contentItemId) ?? 0) + 1,
        );
      }
    }

    const sorted = candidates.sort(
      (a, b) => (attemptCounts.get(a.id) ?? 0) - (attemptCounts.get(b.id) ?? 0),
    );
    const chosen = sorted.slice(0, sec.questionCount);
    const novelCount = chosen.filter(
      (item) => (attemptCounts.get(item.id) ?? 0) === 0,
    ).length;

    const actType: ActivityType =
      sec.skill === "ja.grammar.sentence"
        ? "sentence_building"
        : sec.skill === "ja.listening.sentence"
          ? "listening"
          : sec.skill === "ja.reading.sentence"
            ? "reading"
            : "recognition";

    return {
      kind: "assessment",
      mode: "assessment",
      title: `${profSpec.frameworkLevel} · ${t.t(`proficiency.assessment.sections.${sec.id}`)}`,
      objective: t.t("practice.sessions.objectives.assessment"),
      instruction: t.t("practice.exam.conditions"),
      skillLabel: t.t(`proficiency.assessment.sections.${sec.id}`),
      passScore: profSpec.thresholds.sectionPass,
      assessmentMeta: {
        level: params.level,
        sectionId: sec.id,
        timeLimitSeconds: sec.timeLimitSeconds,
        novelCount,
      },
      introductions: [],
      exercises: chosen.map((item) =>
        makeExercise(
          item,
          sec.skill,
          actType,
          locale,
          candidates,
          confusedMap,
          masteryMap,
        ),
      ),
    };
  }

  return null;
}
