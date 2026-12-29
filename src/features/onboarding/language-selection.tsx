import { LanguageCard } from "@/components/learning/language-card";
import { Button } from "@/components/ui/button";
import { frameworkName, languageName } from "@/localization/labels";
import type { Messages } from "@/localization/messages";
import type { Translator } from "@/localization/translator";
import type { LanguageOption, LearningContext } from "@/server/services/learning-context";
import { continueLanguage } from "./actions";

/**
 * "What do you want to learn?": the platform's front door. Lists the catalog;
 * only available languages can be opened.
 */
export function LanguageSelection({
  t,
  languages,
  started,
  current,
}: {
  t: Translator<Messages>;
  languages: LanguageOption[];
  /** Languages the learner has started, with their current level title. */
  started: Record<string, string>;
  current: LearningContext | null;
}) {
  const returning = Object.keys(started).length > 0;
  const available = languages.filter((l) => l.status === "available");
  const planned = languages.filter((l) => l.status !== "available");

  const card = (l: LanguageOption) => {
    const level = started[l.code];
    return (
      <li key={l.code}>
        <LanguageCard
          code={l.code}
          nativeName={l.nativeName}
          name={languageName(t, l.code)}
          framework={frameworkName(t, l.proficiencyFramework)}
          statusLabel={t.dynamic(["languages", "status", l.status], undefined, l.status)}
          available={l.status === "available"}
          href={l.status === "available" ? `/languages/${l.code}` : undefined}
          detail={level ? t("onboarding.inProgress", { level }) : undefined}
          highlighted={current?.language.code === l.code}
          action={
            level ? (
              <form action={continueLanguage}>
                <input type="hidden" name="language" value={l.code} />
                <Button type="submit" className="w-full">
                  {t("common.actions.continue")}
                </Button>
              </form>
            ) : undefined
          }
        />
      </li>
    );
  };

  return (
    <div className="pt-6 md:pt-12">
      <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
        {returning ? t("onboarding.switchTitle") : t("onboarding.title")}
      </h1>
      <p className="mt-2 max-w-2xl text-lg text-muted">
        {returning ? t("onboarding.switchSubtitle") : t("onboarding.subtitle")}
      </p>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{available.map(card)}</ul>

      {planned.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-sm font-medium tracking-wide text-muted uppercase">
            {t("languages.status.coming_soon")}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{planned.map(card)}</ul>
        </section>
      )}

      {!returning && (
        <div className="mt-16 space-y-14 border-t border-line pt-12 pb-8">
          {/* Why Mastery Matters: Split Header + Visual Kana & Mastery Preview */}
          <section aria-labelledby="overview-pillars-heading" className="space-y-8">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <p className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">
                  Adaptive Mastery Platform
                </p>
                <h2 id="overview-pillars-heading" className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl">
                  Built for what you remember, understand, and produce
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted md:text-base">
                  Instead of chasing empty streaks, every session measures active recall, handwriting precision, and long-term retention.
                </p>
              </div>

              {/* Visual Kana & Mastery Preview Card */}
              <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs lg:col-span-5" aria-hidden="true">
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-accent-soft font-jp text-2xl font-semibold text-accent">
                      あ
                    </span>
                    <div>
                      <p className="text-sm font-semibold">Hiragana · a</p>
                      <p className="text-xs text-muted">3 strokes · Active Recall</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success">
                    JLPT N5
                  </span>
                </div>
                <div className="mt-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted">Recognition &amp; Reading</span>
                    <span className="font-semibold">92%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-sunken">
                    <div className="h-full w-[92%] rounded-full bg-accent-fill" />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-line bg-surface p-5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-1.54Z" />
                    <path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-1.54Z" />
                  </svg>
                </span>
                <h3 className="mt-3 text-base font-semibold">Active Recall</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Practise recognition, sound discrimination, and meaning without passive multiple-choice guessing.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 19l7-7 3 3-7 7-3-3z" />
                    <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
                    <path d="M2 2l7.586 7.586" />
                  </svg>
                </span>
                <h3 className="mt-3 text-base font-semibold">Handwriting Canvas</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Write kana and kanji strokes directly on screen with separate feedback for correctness and precision.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                    <path d="M3 3v5h5" />
                  </svg>
                </span>
                <h3 className="mt-3 text-base font-semibold">Spaced Review</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Confusion pairs and weak items surface automatically right before they fade from memory.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 3l1.9 5.8h6.1l-4.9 3.6 1.9 5.8-5-3.6-5 3.6 1.9-5.8-4.9-3.6h6.1Z" />
                  </svg>
                </span>
                <h3 className="mt-3 text-base font-semibold">Instant Guest Mode</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Try lessons immediately without signing up — upgrade to an account anytime to sync across devices.
                </p>
              </div>
            </div>
          </section>

          {/* 3-Step Learning Loop */}
          <section className="rounded-3xl border border-line bg-surface p-6 md:p-8">
            <p className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">How It Works</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">Three steps to steady fluency</h2>
            <div className="mt-6 grid gap-5 md:grid-cols-3">
              <div className="rounded-2xl bg-paper p-5">
                <span className="text-xs font-bold tracking-wider text-accent uppercase">Step 01</span>
                <h3 className="mt-2 font-semibold">Pick your language &amp; level</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Start with Japanese (Foundation, JLPT N5, or N4) with UI available in Bahasa Indonesia or English.
                </p>
              </div>
              <div className="rounded-2xl bg-paper p-5">
                <span className="text-xs font-bold tracking-wider text-accent uppercase">Step 02</span>
                <h3 className="mt-2 font-semibold">Complete focused lessons</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Learn words, grammar, audio recognition, and stroke-by-stroke writing in structured bite-sized activities.
                </p>
              </div>
              <div className="rounded-2xl bg-paper p-5">
                <span className="text-xs font-bold tracking-wider text-accent uppercase">Step 03</span>
                <h3 className="mt-2 font-semibold">Review &amp; track mastery</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Take mock proficiency assessments and let targeted practice resolve tricky confusion pairs.
                </p>
              </div>
            </div>
          </section>

          {/* FAQ Accordion */}
          <section>
            <h2 className="text-xl font-semibold tracking-tight md:text-2xl">Frequently asked questions</h2>
            <div className="mt-5 space-y-3">
              <details className="group rounded-2xl border border-line bg-surface px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  <span>Do I need an account before trying a lesson?</span>
                  <span className="text-muted transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-muted">
                  No. You can start learning right away in Guest Mode (kept in your browser for up to 30 days), and later create an account or sign in with Google without losing your progress.
                </p>
              </details>
              <details className="group rounded-2xl border border-line bg-surface px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  <span>Which languages and levels are available today?</span>
                  <span className="text-muted transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-muted">
                  Japanese is live today across Foundation (Kana), JLPT N5, and JLPT N4. Additional languages such as English, Mandarin, Korean, Spanish, German, and French are on the roadmap.
                </p>
              </details>
              <details className="group rounded-2xl border border-line bg-surface px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  <span>Can I switch the interface between Bahasa Indonesia and English?</span>
                  <span className="text-muted transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-muted">
                  Yes. Both UI languages are supported across lessons, explanations, and account settings.
                </p>
              </details>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
