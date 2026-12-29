import Link from "next/link";
import { frameworkName, languageName } from "@/localization/labels";
import type { Messages } from "@/localization/messages";
import type { Translator } from "@/localization/translator";
import type { LanguageOption } from "@/server/services/learning-context";

export function LandingOverview({
  t,
  languages,
  isSignedIn = false,
  hasLanguage = false,
  authEnabled = true,
}: {
  t: Translator<Messages>;
  languages: LanguageOption[];
  isSignedIn?: boolean;
  hasLanguage?: boolean;
  authEnabled?: boolean;
}) {
  const available = languages.filter((l) => l.status === "available");
  const planned = languages.filter((l) => l.status !== "available");
  const showAuthButtons = authEnabled && !isSignedIn;

  return (
    <div className="space-y-16 pt-6 pb-10 md:pt-12">
      {/* Split Hero + Kana & Mastery Preview Card */}
      <section className="grid items-center gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <span className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3.5 py-1 text-xs font-semibold tracking-wide text-accent">
            <span className="size-1.5 rounded-full bg-accent-fill" />
            Adaptive Language Learning Platform
          </span>
          <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-5xl sm:leading-[1.12]">
            Master languages through{" "}
            <span className="text-accent">active recall</span> &amp; spaced review.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted md:text-lg">
            Instead of chasing empty streaks, every session measures what you can remember,
            understand, write by hand, and retain long-term.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {showAuthButtons ? (
              <>
                <Link
                  href="/signup"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl bg-accent-fill px-6 font-medium text-accent-ink shadow-xs transition-transform hover:-translate-y-0.5"
                >
                  {t("auth.signup.title")}
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-surface px-6 font-medium text-ink transition-colors hover:bg-sunken"
                >
                  {t("auth.login.title")}
                </Link>
              </>
            ) : (
              <>
                <Link
                  href={hasLanguage ? "/dashboard" : "/languages"}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl bg-accent-fill px-6 font-medium text-accent-ink shadow-xs transition-transform hover:-translate-y-0.5"
                >
                  {hasLanguage ? t("common.actions.continue") : t("onboarding.title")}
                </Link>
                <Link
                  href="/languages"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-surface px-6 font-medium text-ink transition-colors hover:bg-sunken"
                >
                  {t("onboarding.switchTitle")}
                </Link>
              </>
            )}
          </div>
          <p className="text-xs text-muted">
            Sign in or create an account to save your progress, confusion pairs, and JLPT readiness across devices.
          </p>
        </div>

        {/* Visual Kana & Mastery Preview Card */}
        <div
          aria-hidden="true"
          className="rounded-3xl border border-line bg-surface p-6 shadow-[0_18px_50px_-24px_rgba(15,23,42,0.18)] lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-line pb-4">
            <div className="flex items-center gap-3.5">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-accent-soft font-jp text-2xl font-semibold text-accent">
                あ
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">Hiragana · a</p>
                <p className="text-xs text-muted">3 strokes · Active Recall</p>
              </div>
            </div>
            <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success">
              JLPT N5
            </span>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-muted">Recognition &amp; Reading</span>
                <span className="font-semibold text-ink">92%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-sunken">
                <div className="h-full w-[92%] rounded-full bg-accent-fill" />
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-muted">Handwriting Precision</span>
                <span className="font-semibold text-ink">86%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-sunken">
                <div className="h-full w-[86%] rounded-full bg-success-fill" />
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
            <span>UI: Bahasa Indonesia &amp; English</span>
            <span>Foundation → N4</span>
          </div>
        </div>
      </section>

      {/* Supported Languages Catalog Preview */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">
              Curriculum Catalog
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">
              Start with Japanese, more languages on the way
            </h2>
          </div>
          <Link href={showAuthButtons ? "/login" : "/languages"} className="text-sm font-medium text-accent hover:underline">
            {showAuthButtons ? `${t("auth.login.title")} to start learning →` : `${t("onboarding.title")} →`}
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {available.map((l) => (
            <div key={l.code} className="rounded-2xl border border-accent/40 bg-surface p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-jp text-lg font-semibold text-ink">{l.nativeName}</span>
                <span className="rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">
                  {t.dynamic(["languages", "status", l.status], undefined, l.status)}
                </span>
              </div>
              <p className="mt-2 font-medium text-ink">{languageName(t, l.code)}</p>
              <p className="text-xs text-muted">{frameworkName(t, l.proficiencyFramework)}</p>
            </div>
          ))}
          {planned.slice(0, 3).map((l) => (
            <div key={l.code} className="rounded-2xl border border-line bg-surface/60 p-5 opacity-80">
              <div className="flex items-center justify-between">
                <span className="text-lg font-semibold text-ink">{l.nativeName}</span>
                <span className="rounded-full bg-sunken px-2 py-0.5 text-[11px] font-medium text-muted">
                  {t.dynamic(["languages", "status", l.status], undefined, l.status)}
                </span>
              </div>
              <p className="mt-2 font-medium text-ink">{languageName(t, l.code)}</p>
              <p className="text-xs text-muted">{frameworkName(t, l.proficiencyFramework)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4 Core Mastery Pillars */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
          <h3 className="mt-3 text-base font-semibold">Mock Assessments</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Measure genuine JLPT proficiency and surface unseen items for focused study.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight md:text-2xl">Frequently asked questions</h2>
        <div className="space-y-3">
          <details className="group rounded-2xl border border-line bg-surface px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
              <span>Why do I need an account to start learning?</span>
              <span className="text-muted transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              Your spaced-review schedule, confusion pairs, and handwriting accuracy are tied to your personal mastery profile so you can continue seamlessly on any device.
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
        </div>
      </section>
    </div>
  );
}
