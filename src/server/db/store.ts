import fs from "node:fs";
import path from "node:path";
import type { ConfusionPairRecord } from "@/core/analytics/engine";
import type { Locale } from "@/core/learning/types";
import type { MasteryRecord } from "@/core/mastery/engine";
import type { ReviewState } from "@/core/review/scheduler";

export interface LearnerProfile {
  id: string;
  displayName: string;
  locale: Locale;
  targetLanguage: string | null;
  currentLevel: string | null;
  createdAt: number;
}

export interface LearningAttemptRecord {
  id: string;
  learnerId: string;
  contentItemId: string;
  skill: string;
  mode: "learn" | "practice" | "review" | "assessment";
  activityId: string | null;
  practiceStage: string | null;
  correct: boolean;
  score: number;
  response: string | null;
  createdAt: number;
}

export interface AssessmentSectionResultRecord {
  sectionId: string;
  correct: number;
  total: number;
  score: number;
  passed: boolean;
  novelCount: number;
  createdAt: number;
}

export interface PersistedState {
  learner: LearnerProfile;
  attempts: LearningAttemptRecord[];
  mastery: Record<string, MasteryRecord>;
  reviewSchedule: Record<string, ReviewState>;
  confusionPairs: Record<string, ConfusionPairRecord>;
  assessmentSections: Record<string, AssessmentSectionResultRecord>;
}

const DATA_DIR = path.join(process.cwd(), ".data");
const STATE_FILE = path.join(DATA_DIR, "learner-state.json");

function defaultLocale(): Locale {
  return process.env.DEFAULT_LOCALE === "id" ? "id" : "en";
}

function createInitialState(): PersistedState {
  return {
    learner: {
      id: "local-learner",
      displayName: process.env.DEFAULT_LEARNER_NAME?.trim() || "Learner",
      locale: defaultLocale(),
      targetLanguage: null,
      currentLevel: null,
      createdAt: Date.now(),
    },
    attempts: [],
    mastery: {},
    reviewSchedule: {},
    confusionPairs: {},
    assessmentSections: {},
  };
}

function loadFromDisk(): PersistedState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, "utf8");
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const base = createInitialState();
      return {
        learner: { ...base.learner, ...parsed.learner },
        attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
        mastery: parsed.mastery ?? {},
        reviewSchedule: parsed.reviewSchedule ?? {},
        confusionPairs: parsed.confusionPairs ?? {},
        assessmentSections: parsed.assessmentSections ?? {},
      };
    }
  } catch (err) {
    console.warn("[store] Could not read persisted state, using fresh in-memory state:", err);
  }
  return createInitialState();
}

const globalForStore = globalThis as unknown as {
  __llpStore?: PersistedState;
};

export function getStore(): PersistedState {
  if (!globalForStore.__llpStore) {
    globalForStore.__llpStore = loadFromDisk();
  }
  return globalForStore.__llpStore;
}

export function saveStore(): void {
  const state = getStore();
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Ephemeral / read-only filesystem fallback: state remains in memory.
  }
}

export function resetStore(): void {
  globalForStore.__llpStore = createInitialState();
  saveStore();
}
