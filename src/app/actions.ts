"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getJapaneseDataset } from "@/languages/japanese/content";
import { isLocale } from "@/localization/translator";
import { getStore, saveStore } from "@/server/db/store";
import {
  getLearningContext,
  LOCALE_COOKIE,
  setLearnerLevel,
  setLearnerSelection,
  updateLearnerSettings,
} from "@/server/services/learning-context";
import { recordAttempt, type AttemptResultFeedback } from "@/server/services/learning";

export async function selectLanguageAndLevelAction(formData: FormData) {
  const languageCode = String(formData.get("languageCode") ?? "ja");
  const levelSlug = String(formData.get("levelSlug") ?? "foundation");

  const ds = getJapaneseDataset();
  const lang = ds.languages.find((l) => l.code === languageCode);
  if (!lang || lang.status !== "available") {
    redirect("/languages");
  }

  setLearnerSelection(languageCode, levelSlug);
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function switchLevelAction(formData: FormData) {
  const levelSlug = String(formData.get("levelSlug") ?? "foundation");
  setLearnerLevel(levelSlug);
  revalidatePath("/", "layout");
  redirect("/learn");
}

export async function setLocaleAction(formData: FormData) {
  const localeRaw = String(formData.get("locale") ?? "en");
  const returnTo = String(formData.get("returnTo") ?? "/dashboard");
  if (isLocale(localeRaw)) {
    const cookieStore = await cookies();
    cookieStore.set(LOCALE_COOKIE, localeRaw, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
    updateLearnerSettings({ locale: localeRaw });
  }
  revalidatePath("/", "layout");
  redirect(returnTo.startsWith("/") ? returnTo : "/dashboard");
}

export async function saveSettingsAction(formData: FormData) {
  const displayName = String(formData.get("displayName") ?? "");
  const localeRaw = String(formData.get("locale") ?? "en");
  const locale = isLocale(localeRaw) ? localeRaw : "en";

  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  updateLearnerSettings({ displayName, locale });
  revalidatePath("/", "layout");
  redirect("/settings?saved=1");
}

const StrokePointSchema = z.object({
  x: z.number(),
  y: z.number(),
  t: z.number().optional(),
  p: z.number().optional(),
});

const AttemptPayloadSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("choice"),
    contentItemId: z.string().min(1),
    skill: z.string().min(1),
    mode: z.enum(["practice", "review", "assessment"]),
    activityId: z.string().nullable().optional(),
    practiceStage: z.string().nullable().optional(),
    chosenItemId: z.string().optional(),
    chosenOptionIndex: z.number().int().optional(),
  }),
  z.object({
    kind: z.literal("typed"),
    contentItemId: z.string().min(1),
    skill: z.string().min(1),
    mode: z.enum(["practice", "review", "assessment"]),
    activityId: z.string().nullable().optional(),
    practiceStage: z.string().nullable().optional(),
    response: z.string(),
  }),
  z.object({
    kind: z.literal("sentence"),
    contentItemId: z.string().min(1),
    skill: z.string().min(1),
    mode: z.enum(["practice", "review", "assessment"]),
    activityId: z.string().nullable().optional(),
    practiceStage: z.string().nullable().optional(),
    tokens: z.array(z.string()),
  }),
  z.object({
    kind: z.literal("writing"),
    contentItemId: z.string().min(1),
    skill: z.string().min(1),
    mode: z.enum(["practice", "review", "assessment"]),
    activityId: z.string().nullable().optional(),
    practiceStage: z.string().nullable().optional(),
    strokes: z.array(z.array(StrokePointSchema)),
    width: z.number().positive(),
    height: z.number().positive(),
    selfAssessment: z.enum(["correct", "incorrect"]),
    shapeScore: z.number().min(0).max(1).nullable().optional(),
  }),
  z.object({
    kind: z.literal("text_writing"),
    contentItemId: z.string().min(1),
    skill: z.string().min(1),
    mode: z.enum(["practice", "review", "assessment"]),
    activityId: z.string().nullable().optional(),
    practiceStage: z.string().nullable().optional(),
    rating: z.enum(["correct", "partly", "incorrect"]),
  }),
]);

export async function submitAttemptAction(
  payload: unknown,
): Promise<{ ok: true; feedback: AttemptResultFeedback } | { ok: false; error: string }> {
  try {
    const parsed = AttemptPayloadSchema.parse(payload);
    if (parsed.practiceStage) {
      const ds = getJapaneseDataset();
      const [skillId, stageId] = parsed.practiceStage.split(".");
      const skillSpec = ds.practiceSkills.find((s) => s.id === skillId);
      const stageSpec = skillSpec?.stages.find((st) => st.id === stageId);
      if (!stageSpec?.session || stageSpec.session.skill !== parsed.skill) {
        return { ok: false, error: "Invalid practice stage" };
      }
    }

    const ctx = await getLearningContext();
    const feedback = recordAttempt({
      ...parsed,
      locale: ctx.locale,
    });
    revalidatePath("/", "layout");
    return { ok: true, feedback };
  } catch (err) {
    console.error("[submitAttemptAction]", err);
    return { ok: false, error: "Could not save attempt" };
  }
}

export async function saveAssessmentSectionAction(input: {
  level: string;
  sectionId: string;
  correct: number;
  total: number;
  novelCount: number;
}) {
  const ds = getJapaneseDataset();
  const prof = ds.proficiencyLevels.get(input.level);
  if (!prof) return;

  const score = input.total > 0 ? input.correct / input.total : 0;
  const passed = score >= prof.thresholds.sectionPass;
  const store = getStore();
  store.assessmentSections[`${input.level}::${input.sectionId}`] = {
    sectionId: input.sectionId,
    correct: input.correct,
    total: input.total,
    score,
    passed,
    novelCount: input.novelCount,
    createdAt: Date.now(),
  };
  saveStore();
  revalidatePath("/", "layout");
}
