"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { saveAssessmentSectionAction, submitAttemptAction } from "@/app/actions";
import { AudioButton } from "@/audio/AudioButton";
import { useSpeech } from "@/audio/useSpeech";
import {
  summarizeSession,
  type SessionAttemptEntry,
} from "@/core/activities/engine";
import { MasteryBadge } from "@/components/MasteryBadge";
import {
  HandwritingCanvas,
  measureGlyphShapeScore,
} from "@/features/practice/HandwritingCanvas";
import { KanjiStrokePreview } from "@/features/practice/KanjiStrokePreview";
import type { PracticeStrings } from "@/features/practice/session-strings";
import type { Stroke } from "@/handwriting/engine";
import type { AttemptResultFeedback } from "@/server/services/learning";
import type { PracticeSessionPayload } from "@/server/services/practice";

function fmt(tpl: string, vars: Record<string, string | number>) {
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`,
  );
}

export function PracticeSessionClient({
  session,
  strings,
}: {
  session: PracticeSessionPayload;
  strings: PracticeStrings;
}) {
  const { canPlay } = useSpeech();
  const [introIndex, setIntroIndex] = useState(0);
  const [showingIntro, setShowingIntro] = useState(
    session.introductions.length > 0,
  );
  const [exIndex, setExIndex] = useState(0);
  const [typedValue, setTypedValue] = useState("");
  const [selectedTokens, setSelectedTokens] = useState<number[]>([]);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [comparingWriting, setComparingWriting] = useState(false);
  const [modelRevealed, setModelRevealed] = useState(false);
  const [feedback, setFeedback] = useState<AttemptResultFeedback | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [entries, setEntries] = useState<SessionAttemptEntry[]>([]);
  const [finished, setFinished] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Assessment timer
  const [secondsLeft, setSecondsLeft] = useState(
    session.assessmentMeta?.timeLimitSeconds ?? 0,
  );
  const isExam = session.kind === "assessment";

  useEffect(() => {
    if (!isExam || finished || showingIntro) return;
    if (secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isExam, finished, showingIntro, secondsLeft]);

  if (session.exercises.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
        <p className="text-[var(--text-muted)]">{strings.empty}</p>
        <Link
          href="/dashboard"
          className="mt-4 inline-block rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white"
        >
          {strings.backToDashboard}
        </Link>
      </div>
    );
  }

  // 1. Introduction cards (5 at a time)
  if (showingIntro && session.introductions.length > 0) {
    const pageSize = 5;
    const slice = session.introductions.slice(introIndex, introIndex + pageSize);
    const hasMore = introIndex + pageSize < session.introductions.length;
    const isKanjiIntro = slice.some((c) => Boolean(c.meaning));

    return (
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{strings.introTitle}</h2>
          <span className="text-xs font-medium text-[var(--text-muted)]">
            {fmt(strings.introGroup, {
              from: introIndex + 1,
              to: Math.min(introIndex + pageSize, session.introductions.length),
              total: session.introductions.length,
            })}
          </span>
        </div>
        <p className="mb-5 text-sm text-[var(--text-muted)]">
          {isKanjiIntro ? strings.introPromptMeaning : strings.introPrompt}
        </p>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {slice.map((card) => (
            <div
              key={card.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4"
            >
              <div>
                <div className="text-3xl font-bold">{card.character}</div>
                <div className="mt-1 text-sm text-[var(--text-muted)]">
                  {card.meaning
                    ? fmt(strings.introMeaningAs, {
                        character: card.character,
                        meaning: card.meaning,
                        reading: card.reading,
                      })
                    : fmt(strings.introReadAs, {
                        character: card.character,
                        reading: card.reading,
                      })}
                </div>
              </div>
              <AudioButton
                audioUrl={card.audioUrl}
                speechText={card.speechText}
                label={strings.playSound}
                playingLabel={strings.playing}
                size="sm"
              />
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-end">
          {hasMore ? (
            <button
              type="button"
              onClick={() => setIntroIndex((i) => i + pageSize)}
              className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              {strings.introNext}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowingIntro(false)}
              className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              {strings.introStart}
            </button>
          )}
        </div>
      </section>
    );
  }

  // 2. Learning outcome summary
  if (finished) {
    const outcome = summarizeSession(entries, session.passScore);
    const pct = Math.round(outcome.score * 100);
    const passPct = Math.round(outcome.passScore * 100);

    return (
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
        <h2 className="text-2xl font-bold">{strings.outcomeTitle}</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{session.objective}</p>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {strings.outcomeSkill}
            </div>
            <div className="mt-1 font-semibold">{session.skillLabel}</div>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {fmt(strings.outcomeResult, {
                correct: outcome.correct,
                total: outcome.total,
              })}
            </div>
            <div className="mt-1 text-2xl font-bold">{pct}%</div>
            <div
              className={`mt-1 text-xs font-medium ${
                outcome.passed
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-amber-700 dark:text-amber-400"
              }`}
            >
              {outcome.passed
                ? strings.outcomePassed
                : fmt(strings.outcomeNotPassed, { pass: `${passPct}%` })}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {strings.outcomeNextReview}
            </div>
            <div className="mt-1 text-sm font-medium">
              {outcome.nextReviewAt
                ? new Date(outcome.nextReviewAt).toLocaleString()
                : "—"}
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {outcome.improvedCount > 0 && (
                <span className="text-emerald-700 dark:text-emerald-400">
                  {fmt(strings.outcomeImproved, { count: outcome.improvedCount })}
                </span>
              )}
              {outcome.declinedCount > 0 && (
                <span className="text-rose-700 dark:text-rose-400">
                  {fmt(strings.outcomeDeclined, { count: outcome.declinedCount })}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setExIndex(0);
              setEntries([]);
              setFeedback(null);
              setFinished(false);
              setStrokes([]);
              setTypedValue("");
              setSelectedTokens([]);
              setComparingWriting(false);
              setModelRevealed(false);
            }}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm font-semibold hover:border-teal-600"
          >
            {strings.practiceAgain}
          </button>
          <Link
            href={
              session.assessmentMeta
                ? "/proficiency"
                : session.lessonSlug
                  ? `/learn/${session.lessonSlug}`
                  : "/dashboard"
            }
            className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
          >
            {strings.done}
          </Link>
        </div>
      </section>
    );
  }

  // 3. Active exercise
  const ex = session.exercises[exIndex];
  const audioStatus = canPlay(ex.audioUrl, ex.speechText);
  const audioAvailable = audioStatus !== "unavailable";
  const isAudioFirstKana =
    ex.itemType === "ja.kana" && ex.type === "recognition";
  const isListening = ex.type === "listening";

  const advanceOrFinish = (newEntries: SessionAttemptEntry[]) => {
    setFeedback(null);
    setErrorMsg(null);
    setTypedValue("");
    setSelectedTokens([]);
    setStrokes([]);
    setComparingWriting(false);
    setModelRevealed(false);

    if (exIndex + 1 >= session.exercises.length) {
      if (isExam && session.assessmentMeta) {
        const correct = newEntries.filter((e) => e.correct).length;
        startTransition(async () => {
          await saveAssessmentSectionAction({
            level: session.assessmentMeta!.level,
            sectionId: session.assessmentMeta!.sectionId,
            correct,
            total: newEntries.length,
            novelCount: session.assessmentMeta!.novelCount,
          });
          setFinished(true);
        });
      } else {
        setFinished(true);
      }
    } else {
      setExIndex((i) => i + 1);
    }
  };

  const submit = (payload: Parameters<typeof submitAttemptAction>[0], stayForWritingFeedback = false) => {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await submitAttemptAction(payload);
      if (!res.ok) {
        setErrorMsg(strings.feedbackSaveError);
        return;
      }
      const entry: SessionAttemptEntry = {
        contentItemId: ex.contentItemId,
        correct: res.feedback.correct,
        score: res.feedback.score,
        beforeState: res.feedback.beforeState,
        afterState: res.feedback.afterState,
        nextDueAt: res.feedback.nextDueAt,
      };
      const updated = [...entries, entry];
      setEntries(updated);

      if (isExam && !stayForWritingFeedback) {
        advanceOrFinish(updated);
      } else {
        setFeedback(res.feedback);
      }
    });
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          {fmt(strings.progressTemplate, {
            current: exIndex + 1,
            total: session.exercises.length,
          })}
        </div>
        <div className="flex items-center gap-3">
          {isExam && (
            <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-300">
              {secondsLeft > 0
                ? fmt(strings.examTimeLeft, { time: `${mins}:${secs}` })
                : strings.examTimeUp}
            </span>
          )}
          <MasteryBadge
            state={ex.masteryState}
            label={strings.masteryLabels[ex.masteryState] ?? ex.masteryState}
          />
        </div>
      </div>

      {isExam && (
        <p className="mb-4 text-xs font-medium text-[var(--text-muted)]">
          {strings.examConditions}
        </p>
      )}

      {/* Prompt header */}
      <div className="mb-6">
        <p className="text-sm font-medium text-[var(--text-muted)]">{ex.prompt}</p>

        {/* Passage lines */}
        {ex.passageLines && (
          <div className="mt-4 space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            {(!isListening || !audioAvailable || feedback !== null) &&
              ex.passageLines.map((line, i) => (
                <p key={i} className="text-lg leading-relaxed">
                  {line.speaker && (
                    <span className="mr-2 font-semibold text-teal-700 dark:text-teal-400">
                      {line.speaker}:
                    </span>
                  )}
                  {line.text}
                </p>
              ))}
            {isListening && !audioAvailable && (
              <p className="text-xs text-[var(--text-muted)]">
                {strings.comprehensionNoAudio}
              </p>
            )}
          </div>
        )}

        {/* Main visual prompt (hidden when blind audio-first question has working audio) */}
        {!ex.passageLines && (
          <div className="mt-4 flex flex-col items-start gap-3">
            {((!isAudioFirstKana && !isListening) || !audioAvailable || feedback !== null) &&
              ex.displayText &&
              ex.type !== "writing" && (
                <div className="text-3xl font-bold tracking-tight sm:text-4xl">
                  {ex.displayText}
                </div>
              )}

            {ex.subprompt && ex.type !== "writing" && (
              <div className="text-sm text-[var(--text-muted)]">{ex.subprompt}</div>
            )}

            {(ex.audioUrl || ex.speechText) && ex.type !== "recall" && (
              <div className="flex flex-wrap items-center gap-3">
                <AudioButton
                  audioUrl={ex.audioUrl}
                  speechText={ex.speechText}
                  label={feedback ? strings.playAgain : strings.playSound}
                  playingLabel={strings.playing}
                  size={isAudioFirstKana || isListening ? "lg" : "md"}
                />
                {(isAudioFirstKana || isListening) && !audioAvailable && (
                  <p className="text-xs text-[var(--text-muted)]">{strings.noAudio}</p>
                )}
              </div>
            )}

            {ex.nativeAttribution && (
              <p className="text-xs text-[var(--text-muted)]">
                {ex.nativeAttribution.name} #{ex.nativeAttribution.sentence.id} ·{" "}
                {ex.nativeAttribution.sentence.author} ({ex.nativeAttribution.license})
              </p>
            )}
          </div>
        )}
      </div>

      {/* Exercise body */}
      {/* A. Choice-based */}
      {ex.choices && !feedback && (
        <div className="grid gap-3 sm:grid-cols-2">
          {ex.choices.map((choice, idx) => (
            <button
              key={choice.id}
              type="button"
              disabled={isPending}
              onClick={() =>
                submit({
                  kind: "choice",
                  contentItemId: ex.contentItemId,
                  skill: ex.skill,
                  mode: session.mode,
                  activityId: session.activityId,
                  practiceStage: session.practiceStage,
                  chosenItemId: ex.passageLines ? undefined : choice.id,
                  chosenOptionIndex: ex.passageLines ? idx : undefined,
                })
              }
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-4 text-left text-base font-medium transition hover:border-teal-600 hover:bg-teal-50/40 dark:hover:bg-teal-950/30 disabled:opacity-50"
            >
              <span className={ex.itemType === "ja.kana" ? "text-2xl font-bold" : ""}>
                {choice.label}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* B. Typed recall */}
      {ex.type === "recall" && !feedback && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!typedValue.trim()) return;
            submit({
              kind: "typed",
              contentItemId: ex.contentItemId,
              skill: ex.skill,
              mode: session.mode,
              activityId: session.activityId,
              practiceStage: session.practiceStage,
              response: typedValue,
            });
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <input
            type="text"
            value={typedValue}
            onChange={(e) => setTypedValue(e.target.value)}
            placeholder={strings.recallPlaceholder}
            autoFocus
            className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-base outline-none focus:border-teal-600"
          />
          <button
            type="submit"
            disabled={isPending || !typedValue.trim()}
            className="rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
          >
            {strings.check}
          </button>
        </form>
      )}

      {/* C. Sentence building */}
      {ex.type === "sentence_building" && ex.sentenceTokens && !feedback && (
        <div className="space-y-4">
          <div>
            <div className="mb-1.5 text-xs font-medium text-[var(--text-muted)]">
              {strings.sentenceAnswer}
            </div>
            <div className="flex min-h-14 flex-wrap items-center gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] p-3">
              {selectedTokens.length === 0 ? (
                <span className="text-sm text-[var(--text-muted)]">
                  {strings.sentenceEmpty}
                </span>
              ) : (
                selectedTokens.map((tokIdx, pos) => (
                  <button
                    key={`${tokIdx}-${pos}`}
                    type="button"
                    onClick={() =>
                      setSelectedTokens((prev) => prev.filter((_, i) => i !== pos))
                    }
                    className="rounded-lg border border-teal-700/40 bg-[var(--surface)] px-3 py-1.5 text-base font-medium shadow-sm"
                  >
                    {ex.sentenceTokens![tokIdx]}
                  </button>
                ))
              )}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-medium text-[var(--text-muted)]">
              {strings.sentencePieces}
            </div>
            <div className="flex flex-wrap gap-2">
              {ex.sentenceTokens.map((tok, idx) => {
                const used = selectedTokens.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={used}
                    onClick={() => setSelectedTokens((prev) => [...prev, idx])}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-base font-medium hover:border-teal-600 disabled:opacity-30"
                  >
                    {tok}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={isPending || selectedTokens.length === 0}
            onClick={() =>
              submit({
                kind: "sentence",
                contentItemId: ex.contentItemId,
                skill: ex.skill,
                mode: session.mode,
                activityId: session.activityId,
                practiceStage: session.practiceStage,
                tokens: selectedTokens.map((i) => ex.sentenceTokens![i]),
              })
            }
            className="rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
          >
            {strings.check}
          </button>
        </div>
      )}

      {/* D. Handwriting (Kana & Kanji) */}
      {ex.type === "writing" && !feedback && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="text-lg font-semibold">
              {ex.romajiHint && <span className="mr-2">“{ex.romajiHint}”</span>}
              {ex.subprompt && (
                <span className="text-sm font-normal text-[var(--text-muted)]">
                  ({ex.subprompt})
                </span>
              )}
            </div>
            {ex.guidanceStage && (
              <span className="rounded-md bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)]">
                {fmt(strings.writingGuide, {
                  stage: strings.writingStages[ex.guidanceStage] ?? ex.guidanceStage,
                })}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-start gap-6">
            <HandwritingCanvas
              modelCharacter={ex.displayText}
              guidanceStage={ex.guidanceStage ?? "full_example"}
              strokes={strokes}
              onChange={setStrokes}
              canvasLabel={fmt(strings.writingCanvasLabel, {
                prompt: ex.romajiHint ?? ex.displayText ?? "",
              })}
              undoLabel={strings.writingUndo}
              clearLabel={strings.writingClear}
              showHintLabel={strings.writingShowHint}
            />

            {ex.kanjiStrokes && ex.kanjiStrokes.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-[var(--text-muted)]">
                  {strings.writingStrokeOrder}
                </div>
                <KanjiStrokePreview
                  character={ex.displayText ?? ""}
                  strokes={ex.kanjiStrokes}
                  replayLabel={strings.writingReplay}
                  titleLabel={strings.writingStrokeOrder}
                />
              </div>
            )}
          </div>

          {!comparingWriting ? (
            <button
              type="button"
              disabled={strokes.length === 0}
              onClick={() => setComparingWriting(true)}
              className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
            >
              {strings.check}
            </button>
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
              <div className="mb-3 flex items-center gap-4">
                <div className="text-5xl font-bold">{ex.displayText}</div>
                <p className="text-sm font-medium">{strings.writingCompare}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    const shapeScore = measureGlyphShapeScore(
                      strokes,
                      280,
                      280,
                      ex.displayText ?? "",
                    );
                    submit(
                      {
                        kind: "writing",
                        contentItemId: ex.contentItemId,
                        skill: ex.skill,
                        mode: session.mode,
                        activityId: session.activityId,
                        practiceStage: session.practiceStage,
                        strokes,
                        width: 280,
                        height: 280,
                        selfAssessment: "correct",
                        shapeScore,
                      },
                      true,
                    );
                  }}
                  className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  {strings.writingSelfCorrect}
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    const shapeScore = measureGlyphShapeScore(
                      strokes,
                      280,
                      280,
                      ex.displayText ?? "",
                    );
                    submit(
                      {
                        kind: "writing",
                        contentItemId: ex.contentItemId,
                        skill: ex.skill,
                        mode: session.mode,
                        activityId: session.activityId,
                        practiceStage: session.practiceStage,
                        strokes,
                        width: 280,
                        height: 280,
                        selfAssessment: "incorrect",
                        shapeScore,
                      },
                      true,
                    );
                  }}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold"
                >
                  {strings.writingSelfIncorrect}
                </button>
                <button
                  type="button"
                  onClick={() => setComparingWriting(false)}
                  className="rounded-xl px-3 py-2 text-sm text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  {strings.writingKeepWriting}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* E. Text writing (Word, Sentence, Situation, Free) */}
      {ex.type === "production" && !feedback && (
        <div className="space-y-4">
          <HandwritingCanvas
            width={340}
            height={220}
            strokes={strokes}
            onChange={setStrokes}
            canvasLabel={fmt(strings.writingCanvasLabel, {
              prompt: ex.displayText ?? "",
            })}
            undoLabel={strings.writingUndo}
            clearLabel={strings.writingClear}
          />
          <p className="text-xs text-[var(--text-muted)]">{strings.textSelfNote}</p>

          {!modelRevealed ? (
            <button
              type="button"
              onClick={() => setModelRevealed(true)}
              className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              {strings.textShowModel}
            </button>
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
              <div className="text-xs font-medium text-[var(--text-muted)]">
                {ex.isFreeWriting ? strings.textModelFree : strings.textModel}
              </div>
              <div className="mt-1 text-2xl font-bold">{ex.modelAnswer}</div>
              <p className="mt-3 text-sm font-medium">{strings.textCompare}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(["correct", "partly", "incorrect"] as const).map((rating) => (
                  <button
                    key={rating}
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      submit({
                        kind: "text_writing",
                        contentItemId: ex.contentItemId,
                        skill: ex.skill,
                        mode: session.mode,
                        activityId: session.activityId,
                        practiceStage: session.practiceStage,
                        rating,
                      })
                    }
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium hover:border-teal-600"
                  >
                    {ex.isFreeWriting
                      ? rating === "correct"
                        ? strings.textRatingFreeCorrect
                        : rating === "partly"
                          ? strings.textRatingFreePartly
                          : strings.textRatingFreeIncorrect
                      : rating === "correct"
                        ? strings.textRatingCorrect
                        : rating === "partly"
                          ? strings.textRatingPartly
                          : strings.textRatingIncorrect}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <p className="mt-4 text-sm font-medium text-rose-600 dark:text-rose-400">
          {errorMsg}
        </p>
      )}

      {/* Feedback panel */}
      {feedback && (
        <div
          className={`mt-6 rounded-xl border p-4 ${
            feedback.correct
              ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/40"
              : "border-rose-300 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/40"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-base font-bold">
              {feedback.correct ? strings.feedbackCorrect : strings.feedbackIncorrect}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <MasteryBadge
                state={feedback.beforeState}
                label={strings.masteryLabels[feedback.beforeState] ?? feedback.beforeState}
              />
              <span>→</span>
              <MasteryBadge
                state={feedback.afterState}
                label={strings.masteryLabels[feedback.afterState] ?? feedback.afterState}
              />
            </div>
          </div>

          {!feedback.correct && feedback.expectedAnswer && (
            <p className="mt-2 text-sm font-medium">
              {fmt(strings.feedbackAnswer, { answer: feedback.expectedAnswer })}
            </p>
          )}

          {ex.passageGloss && (
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              <span className="font-semibold">{strings.comprehensionGloss} </span>
              {ex.passageGloss}
            </p>
          )}

          {feedback.writingAnalysis && (
            <div className="mt-2 space-y-1 text-sm">
              {feedback.writingAnalysis.checks.map((chk) => (
                <div key={chk.id}>
                  {chk.passed
                    ? fmt(
                        chk.actual === 1
                          ? strings.strokeCheckPassOne
                          : strings.strokeCheckPassOther,
                        { count: chk.actual },
                      )
                    : fmt(strings.strokeCheckFail, {
                        count: chk.actual,
                        expected: chk.expected.join(" / "),
                      })}
                </div>
              ))}
              <div>
                {fmt(
                  strings.writingQuality[feedback.writingAnalysis.quality] ?? "",
                  { character: ex.displayText ?? "" },
                )}
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {feedback.writingAnalysis?.quality === "needs_improvement" && (
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setComparingWriting(false);
                  setStrokes([]);
                }}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold"
              >
                {strings.writingImprove}
              </button>
            )}
            <button
              type="button"
              onClick={() => advanceOrFinish(entries)}
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              {feedback.writingAnalysis?.quality === "needs_improvement"
                ? strings.writingContinueAnyway
                : strings.next}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
