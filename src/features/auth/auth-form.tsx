"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/localization/client";
import { continueAsGuest, logIn, signUp, type AuthState } from "./actions";

const INPUT =
  "mt-2 min-h-12 w-full rounded-xl border border-line bg-paper px-4 text-ink outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/15";

export function AuthForm({
  mode,
  isGuest,
  google,
  initialError = null,
}: {
  mode: "login" | "signup";
  isGuest: boolean;
  /** Whether "Continue with Google" is set up. */
  google: boolean;
  /** Why signing in with Google did not work. */
  initialError?: string | null;
}) {
  const t = useT();
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "login" ? logIn : signUp, {
    error: null,
  });
  const [showPassword, setShowPassword] = useState(false);
  const signup = mode === "signup";
  const error = state.error ?? (state.fields ? null : initialError);

  return (
    <div className="mx-auto w-full max-w-4xl overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_18px_50px_-24px_rgba(15,23,42,0.22)] lg:grid lg:grid-cols-12">
      {/* Left showcase panel: deep indigo/violet with hand-drawn animated kana & active-recall motif */}
      <aside
        aria-hidden="true"
        className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#1e1b4b] via-[#3730a3] to-[#6366f1] p-6 text-white lg:col-span-5 lg:p-8"
      >
        {/* Subtle dot-grid texture */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.45) 1px, transparent 0)",
            backgroundSize: "20px 20px",
          }}
        />
        {/* Ambient glow */}
        <div className="pointer-events-none absolute -right-14 -top-14 size-48 rounded-full bg-indigo-300/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-16 size-56 rounded-full bg-violet-400/20 blur-3xl" />

        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium tracking-wide text-indigo-100 backdrop-blur-sm">
            <span className="size-1.5 rounded-full bg-emerald-300" />
            JLPT · Kana · Active Recall
          </span>
          <span className="font-jp text-sm text-indigo-200/90">日本語</span>
        </div>

        {/* Hand-drawn 2D SVG notebook & animated kana strokes */}
        <div className="relative z-10 my-5 flex items-center justify-center lg:my-8">
          <div className="relative w-full max-w-[260px]">
            {/* Floating flashcard pill 1 */}
            <div className="auth-float absolute -left-3 -top-2 z-20 rounded-xl border border-white/20 bg-white/15 px-3 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur-md">
              <span className="font-jp text-sm font-semibold">あ</span> · a
            </div>
            {/* Floating flashcard pill 2 */}
            <div className="auth-float-delayed absolute -bottom-2 -right-2 z-20 rounded-xl border border-white/20 bg-white/15 px-3 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur-md">
              <span className="font-jp text-sm font-semibold">カ</span> · ka
            </div>

            <svg
              viewBox="0 0 260 210"
              className="h-auto w-full drop-shadow-[0_14px_28px_rgba(15,23,42,0.35)]"
              fill="none"
            >
              {/* Hand-drawn notebook base */}
              <rect
                x="24"
                y="22"
                width="212"
                height="164"
                rx="18"
                fill="rgba(255,255,255,0.11)"
                stroke="rgba(255,255,255,0.38)"
                strokeWidth="2.2"
              />
              {/* Notebook spine & rings */}
              <line x1="60" y1="22" x2="60" y2="186" stroke="rgba(255,255,255,0.28)" strokeWidth="2" />
              <circle cx="42" cy="54" r="5" stroke="rgba(255,255,255,0.55)" strokeWidth="2" />
              <circle cx="42" cy="86" r="5" stroke="rgba(255,255,255,0.55)" strokeWidth="2" />
              <circle cx="42" cy="118" r="5" stroke="rgba(255,255,255,0.55)" strokeWidth="2" />
              <circle cx="42" cy="150" r="5" stroke="rgba(255,255,255,0.55)" strokeWidth="2" />

              {/* Practice grid box */}
              <rect
                x="82"
                y="46"
                width="104"
                height="104"
                rx="14"
                fill="rgba(15,23,42,0.22)"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              <line x1="134" y1="46" x2="134" y2="150" stroke="rgba(255,255,255,0.16)" strokeDasharray="3 3" />
              <line x1="82" y1="98" x2="186" y2="98" stroke="rgba(255,255,255,0.16)" strokeDasharray="3 3" />

              {/* Animated hand-drawn Hiragana "あ" strokes */}
              <path
                d="M102 74 C122 72, 146 70, 162 72"
                stroke="#A5F3FC"
                strokeWidth="5"
                strokeLinecap="round"
                className="auth-kana-stroke"
              />
              <path
                d="M132 58 C128 84, 127 110, 130 136"
                stroke="#FDE68A"
                strokeWidth="5"
                strokeLinecap="round"
                className="auth-kana-stroke"
                style={{ animationDelay: "0.4s" }}
              />
              <path
                d="M153 86 C148 112, 128 134, 108 131 C96 129, 98 109, 118 102 C140 95, 166 105, 163 125 C161 136, 149 142, 138 142"
                stroke="#FFFFFF"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="auth-kana-stroke"
                style={{ animationDelay: "0.8s" }}
              />

              {/* Hand-drawn pencil/stylus accent */}
              <g transform="translate(198 122) rotate(24)">
                <rect x="0" y="0" width="12" height="54" rx="4" fill="#FDE68A" stroke="#1E1B4B" strokeWidth="1.5" />
                <polygon points="0,54 12,54 6,66" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="1.5" />
              </g>
            </svg>
          </div>
        </div>

        <div className="relative z-10 hidden space-y-1.5 lg:block">
          <p className="text-sm font-semibold text-white">Mastery, recall &amp; spaced review</p>
          <p className="text-xs leading-relaxed text-indigo-100/80">
            Practice reading, writing, and active recall at your own pace across every device.
          </p>
        </div>
      </aside>

      {/* Right auth panel */}
      <div className="p-6 sm:p-9 lg:col-span-7 lg:p-10">
        <div className="auth-stagger" style={{ animationDelay: "0ms" }}>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            {t(signup ? "auth.signup.title" : "auth.login.title")}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            {isGuest
              ? t(signup ? "auth.guest.signupDescription" : "auth.guest.loginDescription")
              : t(signup ? "auth.signup.description" : "auth.login.description")}
          </p>
        </div>

        {google && (
          <div className="auth-stagger" style={{ animationDelay: "60ms" }}>
            {/* A full page load: the address answers with a redirect to Google. */}
            <a
              href={`/api/auth/google/start${signup ? "?from=signup" : ""}`}
              className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-line bg-surface px-5 font-medium text-ink shadow-xs transition-all hover:-translate-y-0.5 hover:bg-sunken"
            >
              <GoogleMark />
              {t("auth.google.submit")}
            </a>
            <div className="mt-5 flex items-center gap-3 text-sm text-muted">
              <span className="h-px flex-1 bg-line" />
              {t("auth.google.or")}
              <span className="h-px flex-1 bg-line" />
            </div>
          </div>
        )}

        <form action={action} className="auth-stagger mt-5 flex flex-col gap-4" style={{ animationDelay: "120ms" }}>
          {signup && (
            <div>
              <label htmlFor="displayName" className="text-sm font-medium text-ink">
                {t("auth.fields.name")}
              </label>
              <input
                id="displayName"
                name="displayName"
                defaultValue={state.fields?.displayName}
                required
                maxLength={80}
                autoComplete="name"
                className={INPUT}
              />
            </div>
          )}
          <div>
            <label htmlFor="email" className="text-sm font-medium text-ink">
              {t("auth.fields.email")}
            </label>
            <input
              id="email"
              name="email"
              type="email"
              defaultValue={state.fields?.email}
              required
              autoComplete="email"
              className={INPUT}
            />
          </div>
          <div>
            <label htmlFor="password" className="text-sm font-medium text-ink">
              {t("auth.fields.password")}
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={signup ? 10 : undefined}
                autoComplete={signup ? "new-password" : "current-password"}
                aria-describedby={signup ? "password-hint" : undefined}
                className={`${INPUT} pr-16`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 mt-1 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-medium text-muted transition-colors hover:bg-sunken hover:text-ink"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {signup && (
              <p id="password-hint" className="mt-1.5 text-sm text-muted">
                {t("auth.fields.passwordHint")}
              </p>
            )}
          </div>
          {error && (
            <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
              {t.dynamic(["auth", "errors", error], undefined, t("auth.errors.generic"))}
            </p>
          )}
          <Button type="submit" disabled={pending} className="mt-1 w-full transition-transform active:scale-[0.99]">
            {t(signup ? "auth.signup.submit" : "auth.login.submit")}
          </Button>
        </form>

        <p className="mt-5 text-sm text-muted">
          {t(signup ? "auth.signup.haveAccount" : "auth.login.noAccount")}{" "}
          <Link href={signup ? "/login" : "/signup"} className="font-medium text-accent hover:underline">
            {t(signup ? "auth.login.title" : "auth.signup.title")}
          </Link>
        </p>
        {isGuest ? (
          <p className="mt-4 border-t border-line pt-4 text-sm">
            <Link href="/" className="inline-flex min-h-11 items-center font-medium text-accent hover:underline">
              {t("auth.guest.back")}
            </Link>
          </p>
        ) : (
          <GuestForm />
        )}
        <p className="mt-3 text-sm">
          <Link href="/privacy" className="inline-flex min-h-11 items-center text-muted underline">
            {t("privacy.title")}
          </Link>
        </p>
      </div>
    </div>
  );
}

/** Google's sign-in mark, in the colours its branding rules require. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.33A9 9 0 0 0 9 18z"
      />
      <path fill="#FBBC05" d="M3.97 10.71a5.41 5.41 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3.01-2.33z" />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59A9 9 0 0 0 .96 4.96l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"
      />
    </svg>
  );
}

function GuestForm() {
  const t = useT();
  const [state, action, pending] = useActionState<AuthState>(continueAsGuest, { error: null });
  return (
    <form action={action} className="mt-5 border-t border-line pt-5">
      <Button
        type="submit"
        variant="secondary"
        disabled={pending}
        aria-describedby="guest-hint"
        className="w-full"
      >
        {t("auth.guest.submit")}
      </Button>
      <p id="guest-hint" className="mt-2 text-sm text-muted">
        {t("auth.guest.hint")}
      </p>
      {state.error && (
        <p role="alert" className="mt-2 text-danger">
          {t.dynamic(["auth", "errors", state.error], undefined, t("auth.errors.generic"))}
        </p>
      )}
    </form>
  );
}
