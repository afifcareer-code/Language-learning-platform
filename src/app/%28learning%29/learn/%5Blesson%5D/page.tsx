import Link from "next/link";
import { notFound } from "next/navigation";
import { AudioButton } from "@/audio/AudioButton";
import { MasteryBadge } from "@/components/MasteryBadge";
import { activityGroup, deriveActivityStatus } from "@/core/activities/engine";
import { readinessOfPairs } from "@/core/analytics/engine";
import type { ContentItem, MasteryState } from "@/core/learning/types";
import {
  getJapaneseDataset,
  resolveAudioUrl,
  type GrammarData,
  type KanaData,
  type KanjiData,
  type VocabularyData,
} from "@/languages/japanese/content";
import { createTranslator, pickLocalized } from "@/localization/translator";
import { getStore } from "@/server/db/store";
import { getLearningContext } from "@/server/services/learning-context";
import { getMasteryStateMap } from "@/server/services/overview";

export const dynamic = "force-dynamic";

export default async function LessonDetailPage({
  params,
}: {
  params: Promise<{ lesson: string }>;
}) {
  const { lesson: lessonSlug } = await params;
  const ds = getJapaneseDataset();
  const lesson = ds.lessonsBySlug.get(lessonSlug);
  if (!lesson) notFound();

  const ctx = await getLearningContext();
  const t = createTranslator(ctx.locale);
  const store = getStore();
  const masteryMap = getMasteryStateMap();
  const statusInputMap = new Map<string, { state: MasteryState; attempts: number }>();
  for (const [k, rec] of Object.entries(store.mastery)) {
    statusInputMap.set(k, {
      state: masteryMap.get(k) ?? rec.state,
      attempts: rec.attempts,
    });
  }

  const acts = ds.activitiesByLesson.get(lesson.slug) ?? [];
  const actsWithStatus = acts.map((a) => ({
    activity: a,
    status: deriveActivityStatus(a.itemIds, a.skill, statusInputMap, a.targetMastery),
  }));

  const practiceActs = actsWithStatus.filter(
    (a) => activityGroup(a.activity.type) === "practice",
  );
  const applyActs = actsWithStatus.filter(
    (a) => activityGroup(a.activity.type) === "apply",
  );

  const pairs = acts.flatMap((a) =>
    a.itemIds.map((id) => ({ contentItemId: id, skill: a.skill })),
  );
  const readiness = readinessOfPairs(pairs, masteryMap, 0.8);
  const thresholdCount = Math.ceil(readiness.total * 0.8);

  const items = lesson.items
    .map((id) => ds.itemsById.get(id))
    .filter((x): x is ContentItem => Boolean(x));

  const kanaItems = items.filter((i) => i.type === "ja.kana");
  const vocabItems = items.filter((i) => i.type === "ja.vocabulary");
  const kanjiItems = items.filter((i) => i.type === "ja.kanji");
  const grammarItems = items.filter((i) => i.type === "ja.grammar");

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={`/learn?level=${lesson.levelSlug}`}
          className="text-sm font-medium text-teal-700 hover:underline dark:text-teal-400"
        >
          ← {t.t("dashboard.viewPath")}
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          {pickLocalized(lesson.title, ctx.locale)}
        </h1>
      </div>

      {/* Situation & Objective */}
      <div className="grid gap-4 md:grid-cols-2">
        {lesson.situation && (
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              {t.t("learning.lesson.situation")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed">
              {pickLocalized(lesson.situation, ctx.locale)}
            </p>
          </section>
        )}
        {lesson.objective && (
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              {t.t("learning.lesson.objective")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed">
              {pickLocalized(lesson.objective, ctx.locale)}
            </p>
          </section>
        )}
      </div>

      {/* Learn section (exposure — ungraded) */}
      <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
        <div>
          <h2 className="text-lg font-bold">
            1. {t.t("learning.lesson.groups.learn.title")}
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            {t.t("learning.lesson.groups.learn.description")}
          </p>
        </div>

        {kanaItems.length > 0 && (
          <div>
            <p className="mb-3 text-xs text-[var(--text-muted)]">
              {t.t("learning.lesson.tapToHear")}
            </p>
            <div className="grid gap-3 sm:grid-cols-3 md:grid-cols-5">
              {kanaItems.map((item) => {
                const k = item.data as unknown as KanaData;
                const audioUrl = resolveAudioUrl(k.speechText, ds.audioFiles);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-center"
                  >
                    <span className="text-4xl font-bold">{k.kana}</span>
                    <span className="text-sm font-medium text-[var(--text-muted)]">
                      {k.romaji}
                    </span>
                    <AudioButton
                      audioUrl={audioUrl}
                      speechText={k.speechText}
                      label={t.t("common.audio.playSound")}
                      playingLabel={t.t("common.audio.playing")}
                      size="sm"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {vocabItems.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">
              {t.t("learning.lesson.vocabulary")}
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {t.t("learning.lesson.romajiNote")}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {vocabItems.map((item) => {
                const v = item.data as unknown as VocabularyData;
                const audioUrl = resolveAudioUrl(v.kana, ds.audioFiles);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5"
                  >
                    <div>
                      <div className="text-lg font-bold">
                        {v.kanji ? `${v.kanji} (${v.kana})` : v.kana}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {v.romaji} · {v.partOfSpeech}
                      </div>
                      <div className="mt-1 text-sm">
                        {pickLocalized(v.meaning, ctx.locale)}
                      </div>
                    </div>
                    <AudioButton
                      audioUrl={audioUrl}
                      speechText={v.kana}
                      label={t.t("common.audio.playSound")}
                      playingLabel={t.t("common.audio.playing")}
                      size="sm"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {kanjiItems.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">{t.t("learning.kanji.title")}</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {kanjiItems.map((item) => {
                const k = item.data as unknown as KanjiData;
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5"
                  >
                    <span className="text-3xl font-bold">{k.character}</span>
                    <div className="text-xs">
                      <div className="text-sm font-semibold">
                        {pickLocalized(k.meanings, ctx.locale)}
                      </div>
                      <div className="text-[var(--text-muted)]">
                        On: {k.onyomi.join(", ") || "—"}
                      </div>
                      <div className="text-[var(--text-muted)]">
                        Kun: {k.kunyomi.join(", ") || "—"}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {grammarItems.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">
              {t.t("learning.lesson.grammar")}
            </h3>
            <div className="space-y-3">
              {grammarItems.map((item) => {
                const g = item.data as unknown as GrammarData;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4"
                  >
                    <div className="text-base font-bold">{g.pattern}</div>
                    <div className="text-sm font-medium text-teal-700 dark:text-teal-400">
                      {pickLocalized(g.meaning, ctx.locale)}
                    </div>
                    <p className="mt-2 text-sm text-[var(--text-muted)]">
                      {pickLocalized(g.explanation, ctx.locale)}
                    </p>
                    {g.examples.length > 0 && (
                      <div className="mt-3 space-y-2 border-t border-[var(--border)] pt-3">
                        <div className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                          {t.t("learning.lesson.examples")}
                        </div>
                        {g.examples.map((ex, i) => (
                          <div key={i} className="text-sm">
                            <div className="font-medium">{ex.ja}</div>
                            <div className="text-xs text-[var(--text-muted)]">
                              {ex.romaji} — {pickLocalized(ex.translation, ctx.locale)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {g.commonErrors && g.commonErrors.length > 0 && (
                      <div className="mt-3 border-t border-[var(--border)] pt-3">
                        <div className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                          {t.t("learning.lesson.commonErrors")}
                        </div>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[var(--text-muted)]">
                          {g.commonErrors.map((err, i) => (
                            <li key={i}>{pickLocalized(err, ctx.locale)}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Practice & Apply */}
      {[
        {
          num: 2,
          title: t.t("learning.lesson.groups.practice.title"),
          desc: t.t("learning.lesson.groups.practice.description"),
          list: practiceActs,
        },
        {
          num: 3,
          title: t.t("learning.lesson.groups.apply.title"),
          desc: t.t("learning.lesson.groups.apply.description"),
          list: applyActs,
        },
      ]
        .filter((g) => g.list.length > 0)
        .map((group) => (
          <section key={group.num} className="space-y-3">
            <div>
              <h2 className="text-lg font-bold">
                {group.num}. {group.title}
              </h2>
              <p className="text-sm text-[var(--text-muted)]">{group.desc}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {group.list.map(({ activity, status }) => (
                <div
                  key={activity.id}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                        {t.t(`common.activityTypes.${activity.type}`)}
                      </span>
                      <MasteryBadge
                        state={
                          status === "outcome_achieved"
                            ? "proficient"
                            : status === "completed"
                              ? "practicing"
                              : status === "in_progress"
                                ? "learning"
                                : "not_started"
                        }
                        label={t.t(`common.activityStatus.${status}`)}
                      />
                    </div>
                    <h3 className="mt-2 font-bold">
                      {activity.text[ctx.locale].title}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      {activity.text[ctx.locale].objective}
                    </p>
                  </div>
                  <div className="mt-4">
                    <Link
                      href={`/activities/${activity.id}`}
                      className="inline-flex rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      {t.t("learning.startActivity")}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}

      {/* Check (Readiness) */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
        <h2 className="text-lg font-bold">
          4. {t.t("learning.lesson.groups.check.title")}
        </h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {t.t("learning.lesson.groups.check.description", {
            threshold: thresholdCount,
          })}
        </p>
        <div className="mt-3 text-sm font-semibold text-teal-700 dark:text-teal-400">
          {t.t("learning.lesson.readiness", {
            ready: readiness.ready,
            total: readiness.total,
          })}{" "}
          ({Math.round(readiness.ratio * 100)}%)
        </div>
      </section>
    </div>
  );
}
