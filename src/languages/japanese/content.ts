import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type {
  ActivityDefinition,
} from "@/core/activities/engine";
import { evaluationFor } from "@/core/activities/engine";
import type {
  ActivityType,
  ContentItem,
  LocalizedText,
  MasteryState,
  SkillDefinition,
} from "@/core/learning/types";
import type { PracticeSkillSpec } from "@/core/practice/engine";
import type { CompetencySpec } from "@/core/proficiency/engine";

export interface LanguageCatalogEntry {
  code: string;
  name: string;
  nativeName: string;
  status: "available" | "coming_soon";
  writingSystem: string;
  proficiencyFramework: string;
}

export interface LevelSpec {
  slug: string;
  frameworkLevel: string | null;
  courses: string[];
  title: LocalizedText;
  description: LocalizedText;
}

export interface LessonSpec {
  id: string;
  courseSlug: string;
  levelSlug: string;
  slug: string;
  title: LocalizedText;
  situation?: LocalizedText;
  objective?: LocalizedText;
  items: string[];
  sortOrder: number;
}

export interface CourseSpec {
  slug: string;
  levelSlug: string;
  title: LocalizedText;
  description: LocalizedText;
  lessonObjective?: LocalizedText;
  activityTemplates: string;
  lessons: LessonSpec[];
  sortOrder: number;
}

export interface KanaData {
  script: "hiragana" | "katakana";
  kana: string;
  romaji: string;
  alternateRomaji?: string[];
  row: string;
  strokeCount: number;
  alternateStrokeCounts?: number[];
  speechText: string;
}

export interface VocabularyData {
  kana: string;
  kanji?: string;
  romaji: string;
  affix?: "prefix" | "suffix";
  partOfSpeech: string;
  meaning: LocalizedText;
  level: string;
}

export interface GrammarData {
  slug: string;
  pattern: string;
  meaning: LocalizedText;
  explanation: LocalizedText;
  examples: Array<{
    ja: string;
    romaji: string;
    translation: LocalizedText;
  }>;
  commonErrors?: LocalizedText[];
  level: string;
}

export interface SentenceData {
  slug: string;
  text: string;
  tokens: string[];
  romaji: string;
  grammar?: string;
  translation: LocalizedText;
  level: string;
}

export interface KanjiData {
  character: string;
  meanings: LocalizedText;
  onyomi: string[];
  kunyomi: string[];
  strokeCount: number;
  strokes: string[];
  level: string;
}

export interface PassageData {
  slug: string;
  form: string;
  level: string;
  lines: Array<{ speaker?: string; text: string }>;
  answer: number;
  credit?: {
    author: string;
    work: string;
    url?: string;
    license: string;
  };
  comprehension: Record<
    "en" | "id",
    { question: string; options: string[]; gloss?: string }
  >;
}

export interface NativeSentenceData {
  slug: string;
  text: string;
  translation: LocalizedText;
  source: {
    name: string;
    license: string;
    sentence: { id: number; author: string };
    translations: Record<"en" | "id", { id: number; author: string }>;
  };
}

export interface SituationData {
  slug: string;
  kind: "context" | "free";
  model: string;
  romaji: string;
  prompt: LocalizedText;
  level: string;
}

export interface ProficiencyLevelSpec {
  level: string;
  frameworkLevel: string;
  prerequisiteLevel: string;
  prerequisiteSkills: string[];
  domains: string[];
  thresholds: {
    secureShare: number;
    retainedShare: number;
    prerequisiteShare: number;
    sectionPass: number;
    overallPass: number;
  };
  competencies: CompetencySpec[];
  assessment: {
    sections: Array<{
      id: string;
      domain: string;
      skill: string;
      questionCount: number;
      timeLimitSeconds: number;
    }>;
  };
}

export interface JapaneseDataset {
  languages: LanguageCatalogEntry[];
  levels: LevelSpec[];
  courses: CourseSpec[];
  lessonsBySlug: Map<string, LessonSpec>;
  activities: ActivityDefinition[];
  activitiesById: Map<string, ActivityDefinition>;
  activitiesByLesson: Map<string, ActivityDefinition[]>;
  items: ContentItem[];
  itemsById: Map<string, ContentItem>;
  itemsByType: Map<string, ContentItem[]>;
  confusionPairs: Array<[string, string]>;
  practiceSkills: PracticeSkillSpec[];
  proficiencyLevels: Map<string, ProficiencyLevelSpec>;
  proficiencyFramework: Array<{
    level: string;
    frameworkLevel: string;
    prerequisite: string;
    cefrReference: string;
    status: "implemented" | "planned";
    domains: string[];
    summary: LocalizedText;
  }>;
  audioFiles: Set<string>;
}

export const JAPANESE_SKILLS: SkillDefinition[] = [
  {
    id: "ja.kana.recognition",
    label: { en: "Kana recognition", id: "Pengenalan kana" },
    stage: "recognition",
    capability: "character-recognition",
  },
  {
    id: "ja.kana.reading",
    label: { en: "Kana reading", id: "Membaca kana" },
    stage: "recall",
    capability: "reading",
  },
  {
    id: "ja.kana.writing",
    label: { en: "Kana writing", id: "Menulis kana" },
    stage: "production",
    capability: "character-writing",
  },
  {
    id: "ja.vocab.recognition",
    label: { en: "Vocabulary recognition", id: "Pengenalan kosakata" },
    stage: "recognition",
    capability: "vocabulary",
  },
  {
    id: "ja.vocab.recall",
    label: { en: "Vocabulary recall", id: "Mengingat kosakata" },
    stage: "recall",
    capability: "vocabulary",
  },
  {
    id: "ja.kanji.meaning",
    label: { en: "Kanji meaning", id: "Makna kanji" },
    stage: "recognition",
    capability: "character-recognition",
  },
  {
    id: "ja.kanji.reading",
    label: { en: "Kanji reading", id: "Bacaan kanji" },
    stage: "recognition",
    capability: "character-recognition",
  },
  {
    id: "ja.kanji.writing",
    label: { en: "Kanji writing", id: "Menulis kanji" },
    stage: "production",
    capability: "character-writing",
  },
  {
    id: "ja.grammar.sentence",
    label: { en: "Sentence building", id: "Menyusun kalimat" },
    stage: "production",
    capability: "grammar",
  },
  {
    id: "ja.reading.sentence",
    label: { en: "Sentence reading", id: "Membaca kalimat" },
    stage: "understanding",
    capability: "reading",
  },
  {
    id: "ja.listening.sentence",
    label: { en: "Sentence listening", id: "Menyimak kalimat" },
    stage: "understanding",
    capability: "listening",
  },
  {
    id: "ja.listening.word",
    label: { en: "Word listening", id: "Menyimak kata" },
    stage: "recognition",
    capability: "listening",
  },
  {
    id: "ja.reading.native",
    label: { en: "Native sentence reading", id: "Membaca kalimat asli" },
    stage: "understanding",
    capability: "reading",
  },
  {
    id: "ja.listening.native",
    label: { en: "Native sentence listening", id: "Menyimak kalimat asli" },
    stage: "understanding",
    capability: "listening",
  },
  {
    id: "ja.reading.passage",
    label: { en: "Passage reading", id: "Membaca bacaan" },
    stage: "understanding",
    capability: "reading",
  },
  {
    id: "ja.listening.dialogue",
    label: { en: "Conversation listening", id: "Menyimak percakapan" },
    stage: "understanding",
    capability: "listening",
  },
  {
    id: "ja.word.writing",
    label: { en: "Word handwriting", id: "Menulis kata" },
    stage: "production",
    capability: "writing",
  },
  {
    id: "ja.sentence.writing",
    label: { en: "Sentence handwriting", id: "Menulis kalimat" },
    stage: "production",
    capability: "writing",
  },
  {
    id: "ja.situation.writing",
    label: { en: "Situational writing", id: "Menulis situasional" },
    stage: "production",
    capability: "writing",
  },
];

function readJson<T>(...parts: string[]): T {
  const fullPath = path.join(process.cwd(), ...parts);
  return JSON.parse(fs.readFileSync(fullPath, "utf8")) as T;
}

function hiraganaToKatakana(text: string): string {
  return text.replace(/[\u3041-\u3096]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) + 0x60),
  );
}

function formatActivityText(
  tpl: string,
  vars: Record<string, string | number>,
): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`,
  );
}

let cachedDataset: JapaneseDataset | null = null;

export function getJapaneseDataset(): JapaneseDataset {
  if (cachedDataset) return cachedDataset;

  const langFile = readJson<{ languages: LanguageCatalogEntry[] }>(
    "data",
    "languages.json",
  );
  const levelsFile = readJson<{ levels: LevelSpec[] }>(
    "data",
    "japanese",
    "curriculum",
    "levels.json",
  );

  const audioDir = path.join(process.cwd(), "public", "audio", "ja");
  const audioFiles = new Set<string>(
    fs.existsSync(audioDir)
      ? fs.readdirSync(audioDir).filter((f) => f.endsWith(".mp3"))
      : [],
  );

  const items: ContentItem[] = [];
  const itemsById = new Map<string, ContentItem>();
  const itemsByType = new Map<string, ContentItem[]>();

  function addItem(item: ContentItem) {
    items.push(item);
    itemsById.set(item.id, item);
    const list = itemsByType.get(item.type) ?? [];
    list.push(item);
    itemsByType.set(item.type, list);
  }

  let sortOrder = 0;

  // 1. Kana
  for (const script of ["hiragana", "katakana"] as const) {
    const file = readJson<{
      characters: Array<Omit<KanaData, "script" | "speechText">>;
    }>("data", "japanese", "characters", `${script}.json`);
    for (const c of file.characters) {
      const id = `${script}:${c.kana}`;
      const speechText =
        script === "hiragana" ? hiraganaToKatakana(c.kana) : c.kana;
      addItem({
        id,
        languageCode: "ja",
        type: "ja.kana",
        key: id,
        data: {
          ...c,
          script,
          speechText,
        } satisfies KanaData as unknown as Record<string, unknown>,
        tags: [script, c.row],
        sortOrder: sortOrder++,
      });
    }
  }

  // 2. Vocabulary
  const vocabDir = path.join(process.cwd(), "data", "japanese", "vocabulary");
  const vocabCounts = new Map<string, number>();
  for (const file of fs.readdirSync(vocabDir).sort()) {
    if (!file.endsWith(".json")) continue;
    const parsed = readJson<{
      level: string;
      items: Array<Omit<VocabularyData, "level">>;
    }>("data", "japanese", "vocabulary", file);
    for (const v of parsed.items) {
      const base =
        "vocabulary:" +
        (v.affix === "suffix"
          ? `〜${v.kana}`
          : v.affix === "prefix"
            ? `${v.kana}〜`
            : v.kana);
      const count = (vocabCounts.get(base) ?? 0) + 1;
      vocabCounts.set(base, count);
      const id = count === 1 ? base : `${base}:${count}`;
      addItem({
        id,
        languageCode: "ja",
        type: "ja.vocabulary",
        key: id,
        data: {
          ...v,
          level: parsed.level,
        } satisfies VocabularyData as unknown as Record<string, unknown>,
        tags: [parsed.level, v.partOfSpeech],
        sortOrder: sortOrder++,
      });
    }
  }

  // 3. Grammar
  const grammarDir = path.join(process.cwd(), "data", "japanese", "grammar");
  for (const file of fs.readdirSync(grammarDir).sort()) {
    if (!file.endsWith(".json")) continue;
    const parsed = readJson<{
      level: string;
      items: Array<Omit<GrammarData, "level">>;
    }>("data", "japanese", "grammar", file);
    for (const g of parsed.items) {
      const id = `grammar:${g.slug}`;
      addItem({
        id,
        languageCode: "ja",
        type: "ja.grammar",
        key: id,
        data: {
          ...g,
          level: parsed.level,
        } satisfies GrammarData as unknown as Record<string, unknown>,
        tags: [parsed.level],
        sortOrder: sortOrder++,
      });
    }
  }

  // 4. Sentences
  const sentDir = path.join(process.cwd(), "data", "japanese", "sentences");
  for (const file of fs.readdirSync(sentDir).sort()) {
    if (!file.endsWith(".json")) continue;
    const parsed = readJson<{
      level: string;
      items: Array<Omit<SentenceData, "level">>;
    }>("data", "japanese", "sentences", file);
    for (const s of parsed.items) {
      const id = `sentence:${s.slug}`;
      addItem({
        id,
        languageCode: "ja",
        type: "ja.sentence",
        key: id,
        data: {
          ...s,
          level: parsed.level,
        } satisfies SentenceData as unknown as Record<string, unknown>,
        tags: [parsed.level],
        sortOrder: sortOrder++,
      });
    }
  }

  // 5. Kanji
  for (const lvl of ["n5", "n4"]) {
    const parsed = readJson<{
      level: string;
      items: Array<Omit<KanjiData, "level">>;
    }>("data", "japanese", "kanji", `${lvl}.json`);
    for (const k of parsed.items) {
      const id = `kanji:${k.character}`;
      addItem({
        id,
        languageCode: "ja",
        type: "ja.kanji",
        key: id,
        data: {
          ...k,
          level: parsed.level,
        } satisfies KanjiData as unknown as Record<string, unknown>,
        tags: [parsed.level],
        sortOrder: sortOrder++,
      });
    }
  }

  // 6. Passages
  const passageDir = path.join(process.cwd(), "data", "japanese", "passages");
  for (const file of fs.readdirSync(passageDir).sort()) {
    if (!file.endsWith(".json")) continue;
    const parsed = readJson<{
      level: string;
      items: Array<PassageData>;
    }>("data", "japanese", "passages", file);
    for (const p of parsed.items) {
      const id = `passage:${p.slug}`;
      addItem({
        id,
        languageCode: "ja",
        type: "ja.passage",
        key: id,
        data: {
          ...p,
          level: p.level ?? parsed.level,
        } as unknown as Record<string, unknown>,
        tags: [p.level ?? parsed.level, p.form],
        sortOrder: sortOrder++,
      });
    }
  }

  // 7. Native Tatoeba
  const nativeFile = readJson<{
    level: string;
    items: NativeSentenceData[];
  }>("data", "japanese", "native", "tatoeba.json");
  for (const n of nativeFile.items) {
    const id = `native:${n.slug}`;
    addItem({
      id,
      languageCode: "ja",
      type: "ja.native",
      key: id,
      data: n as unknown as Record<string, unknown>,
      tags: [nativeFile.level],
      sortOrder: sortOrder++,
    });
  }

  // 8. Situations
  const sitFile = readJson<{
    level: string;
    items: Array<Omit<SituationData, "level">>;
  }>("data", "japanese", "situations", "n5-situations.json");
  for (const sit of sitFile.items) {
    const id = `situation:${sit.slug}`;
    addItem({
      id,
      languageCode: "ja",
      type: "ja.situation",
      key: id,
      data: {
        ...sit,
        level: sitFile.level,
      } satisfies SituationData as unknown as Record<string, unknown>,
      tags: [sitFile.level, sit.kind],
      sortOrder: sortOrder++,
    });
  }

  // 9. Activity templates
  interface RawActivityTemplate {
    key: string;
    type: ActivityType;
    skill: string;
    contentType: string;
    difficulty: number;
    successCriteria: string[];
    passScore: number;
    targetMastery: MasteryState;
    text: Record<
      "en" | "id",
      {
        title: string;
        objective: string;
        instruction: string;
        explanation: string;
      }
    >;
  }
  const templatesByName = new Map<string, RawActivityTemplate[]>();
  for (const name of ["kana", "n5-lesson", "n4-lesson"]) {
    const parsed = readJson<{ templates: RawActivityTemplate[] }>(
      "data",
      "japanese",
      "activities",
      `${name}.json`,
    );
    templatesByName.set(name, parsed.templates);
  }

  // 10. Courses, lessons, activities
  const courses: CourseSpec[] = [];
  const lessonsBySlug = new Map<string, LessonSpec>();
  const activities: ActivityDefinition[] = [];
  const activitiesById = new Map<string, ActivityDefinition>();
  const activitiesByLesson = new Map<string, ActivityDefinition[]>();

  let courseOrder = 0;
  for (const level of levelsFile.levels) {
    for (const courseSlug of level.courses) {
      const rawCourse = readJson<{
        slug: string;
        title: LocalizedText;
        description: LocalizedText;
        lessonObjective?: LocalizedText;
        activityTemplates: string;
        lessons: Array<{
          slug: string;
          title: LocalizedText;
          situation?: LocalizedText;
          objective?: LocalizedText;
          items: string[];
        }>;
      }>("data", "japanese", "curriculum", "courses", `${courseSlug}.json`);

      const courseLessons: LessonSpec[] = [];
      let lessonOrder = 0;

      for (const rawLesson of rawCourse.lessons) {
        const validItems = rawLesson.items.filter((id) => itemsById.has(id));
        const charactersList = validItems
          .map((id) => itemsById.get(id))
          .filter((item): item is ContentItem => item?.type === "ja.kana")
          .map((item) => (item.data as unknown as KanaData).kana)
          .join(" ");

        const lessonObjective: LocalizedText | undefined =
          rawLesson.objective ??
          (rawCourse.lessonObjective
            ? {
                en: formatActivityText(rawCourse.lessonObjective.en, {
                  characters: charactersList,
                }),
                id: formatActivityText(rawCourse.lessonObjective.id, {
                  characters: charactersList,
                }),
              }
            : undefined);

        const lesson: LessonSpec = {
          id: rawLesson.slug,
          courseSlug,
          levelSlug: level.slug,
          slug: rawLesson.slug,
          title: rawLesson.title,
          situation: rawLesson.situation,
          objective: lessonObjective,
          items: validItems,
          sortOrder: lessonOrder++,
        };

        courseLessons.push(lesson);
        lessonsBySlug.set(lesson.slug, lesson);

        const templates = templatesByName.get(rawCourse.activityTemplates) ?? [];
        const lessonActs: ActivityDefinition[] = [];
        let actOrder = 0;

        for (const tpl of templates) {
          const matchingIds = validItems.filter(
            (id) => itemsById.get(id)?.type === tpl.contentType,
          );
          if (matchingIds.length === 0) continue;

          const scriptName =
            courseSlug === "hiragana"
              ? { en: "hiragana", id: "hiragana" }
              : courseSlug === "katakana"
                ? { en: "katakana", id: "katakana" }
                : { en: "Japanese", id: "bahasa Jepang" };

          const varsEn = {
            script: scriptName.en,
            characters: charactersList,
            lesson: rawLesson.title.en,
            count: matchingIds.length,
          };
          const varsId = {
            script: scriptName.id,
            characters: charactersList,
            lesson: rawLesson.title.id,
            count: matchingIds.length,
          };

          const actId = `${lesson.slug}--${tpl.key}`;
          const activity: ActivityDefinition = {
            id: actId,
            lessonId: lesson.slug,
            key: tpl.key,
            type: tpl.type,
            skill: tpl.skill,
            difficulty: tpl.difficulty,
            evaluation: evaluationFor(tpl.type),
            successCriteria: tpl.successCriteria,
            passScore: tpl.passScore,
            targetMastery: tpl.targetMastery,
            itemIds: matchingIds,
            text: {
              en: {
                title: formatActivityText(tpl.text.en.title, varsEn),
                objective: formatActivityText(tpl.text.en.objective, varsEn),
                instruction: formatActivityText(tpl.text.en.instruction, varsEn),
                explanation: formatActivityText(tpl.text.en.explanation, varsEn),
              },
              id: {
                title: formatActivityText(tpl.text.id.title, varsId),
                objective: formatActivityText(tpl.text.id.objective, varsId),
                instruction: formatActivityText(tpl.text.id.instruction, varsId),
                explanation: formatActivityText(tpl.text.id.explanation, varsId),
              },
            },
            sortOrder: actOrder++,
          };

          activities.push(activity);
          activitiesById.set(actId, activity);
          lessonActs.push(activity);
        }

        activitiesByLesson.set(lesson.slug, lessonActs);
      }

      courses.push({
        slug: rawCourse.slug,
        levelSlug: level.slug,
        title: rawCourse.title,
        description: rawCourse.description,
        lessonObjective: rawCourse.lessonObjective,
        activityTemplates: rawCourse.activityTemplates,
        lessons: courseLessons,
        sortOrder: courseOrder++,
      });
    }
  }

  const confusionFile = readJson<{ pairs: Array<[string, string]> }>(
    "data",
    "japanese",
    "confusion",
    "kana.json",
  );
  const practiceFile = readJson<{ skills: PracticeSkillSpec[] }>(
    "data",
    "japanese",
    "practice",
    "framework.json",
  );
  const profFrameworkFile = readJson<{
    levels: JapaneseDataset["proficiencyFramework"];
  }>("data", "japanese", "proficiency", "framework.json");

  const proficiencyLevels = new Map<string, ProficiencyLevelSpec>();
  for (const lvl of ["n5", "n4"]) {
    const spec = readJson<ProficiencyLevelSpec>(
      "data",
      "japanese",
      "proficiency",
      `${lvl}.json`,
    );
    proficiencyLevels.set(lvl, spec);
  }

  cachedDataset = {
    languages: langFile.languages,
    levels: levelsFile.levels,
    courses,
    lessonsBySlug,
    activities,
    activitiesById,
    activitiesByLesson,
    items,
    itemsById,
    itemsByType,
    confusionPairs: confusionFile.pairs,
    practiceSkills: practiceFile.skills,
    proficiencyLevels,
    proficiencyFramework: profFrameworkFile.levels,
    audioFiles,
  };

  return cachedDataset;
}

export function resolveAudioUrl(
  text: string | undefined,
  audioFiles: Set<string>,
): string | null {
  if (!text) return null;
  const hash = crypto
    .createHash("sha1")
    .update(text)
    .digest("hex")
    .slice(0, 12);
  const filename = `${hash}.mp3`;
  return audioFiles.has(filename) ? `/audio/ja/${filename}` : null;
}

export function normalizeRomaji(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\s\-_.'’]+/g, "")
    .replace(/ou/g, "o")
    .replace(/oo/g, "o")
    .replace(/uu/g, "u");
}

export function checkTypedResponse(
  item: ContentItem,
  response: string,
): { correct: boolean; expected: string; matchedOtherId?: string } {
  const clean = response.trim().toLowerCase();
  const norm = normalizeRomaji(response);

  if (item.type === "ja.kana") {
    const d = item.data as unknown as KanaData;
    const accepted = [d.romaji, ...(d.alternateRomaji ?? []), d.kana];
    const correct = accepted.some(
      (a) => a.toLowerCase() === clean || normalizeRomaji(a) === norm,
    );
    if (correct) return { correct: true, expected: d.romaji };

    // Check if response matches another kana in the same script
    const ds = getJapaneseDataset();
    const sameScript = (ds.itemsByType.get("ja.kana") ?? []).filter(
      (other) =>
        other.id !== item.id &&
        (other.data as unknown as KanaData).script === d.script,
    );
    const confused = sameScript.find((other) => {
      const od = other.data as unknown as KanaData;
      return [od.romaji, ...(od.alternateRomaji ?? [])].some(
        (a) => a.toLowerCase() === clean,
      );
    });
    return {
      correct: false,
      expected: d.romaji,
      matchedOtherId: confused?.id,
    };
  }

  if (item.type === "ja.vocabulary") {
    const d = item.data as unknown as VocabularyData;
    const accepted = [d.kana, d.kanji, d.romaji].filter(
      (x): x is string => Boolean(x),
    );
    const correct = accepted.some(
      (a) =>
        a.toLowerCase() === clean ||
        normalizeRomaji(a) === norm ||
        a.replace(/\s+/g, "") === clean.replace(/\s+/g, ""),
    );
    return {
      correct,
      expected: d.kanji ? `${d.kana} (${d.romaji})` : `${d.kana} (${d.romaji})`,
    };
  }

  return { correct: false, expected: item.key };
}
