export type Locale = "en" | "id";

export type LocalizedText = Record<Locale, string>;

export type LearningStage =
  | "recognition"
  | "understanding"
  | "recall"
  | "production"
  | "automaticity"
  | "retention";

export type MasteryState =
  | "not_started"
  | "learning"
  | "practicing"
  | "proficient"
  | "mastered"
  | "needs_review";

export type Capability =
  | "reading"
  | "writing"
  | "listening"
  | "vocabulary"
  | "grammar"
  | "character-recognition"
  | "character-writing";

export const ACTIVITY_TYPES = [
  "recognition",
  "recall",
  "multiple_choice",
  "matching",
  "writing",
  "listening",
  "reading",
  "translation",
  "sentence_building",
  "grammar_application",
  "speaking",
  "shadowing",
  "production",
] as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export type EvaluationStrategy =
  | "choice"
  | "typed_response"
  | "self_assessment_with_checks";

export interface SkillDefinition {
  id: string;
  label: LocalizedText;
  stage: LearningStage;
  capability: Capability;
}

export interface ContentItem<TData = Record<string, unknown>> {
  id: string;
  languageCode: string;
  type: string;
  key: string;
  data: TData;
  tags: string[];
  sortOrder: number;
}

export interface AttemptOutcome {
  correct: boolean;
  score: number;
  timestamp: number;
}
