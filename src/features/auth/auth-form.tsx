"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useT } from "@/localization/client";
import { continueAsGuest, logIn, signUp, type AuthState } from "./actions";

const INPUT =
  "mt-2 min-h-12 w-full rounded-xl border border-line bg-paper px-4 outline-none focus:border-accent";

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
  const signup = mode === "signup";
  const error = state.error ?? (state.fields ? null : initialError);
  return (
    <Card className="mx-auto w-full max-w-md">
      <h1 className="text-2xl font-semibold">{t(signup ? "auth.signup.title" : "auth.login.title")}</h1>
      <p className="mt-1 text-sm text-muted">
        {isGuest
          ? t(signup ? "auth.guest.signupDescription" : "auth.guest.loginDescription")
          : t(signup ? "auth.signup.description" : "auth.login.description")}
      </p>
      {google && (
        <>
          {/* A full page load: the address answers with a redirect to Google. */}
          <a
            href={`/api/auth/google/start${signup ? "?from=signup" : ""}`}
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-line bg-surface px-5 font-medium text-ink transition-colors hover:bg-sunken"
          >
            <GoogleMark />
            {t("auth.google.submit")}
          </a>
          <div className="mt-5 flex items-center gap-3 text-sm text-muted">
            <span className="h-px flex-1 bg-line" />
            {t("auth.google.or")}
            <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}
      <form action={action} className="mt-5 flex flex-col gap-4">
        {signup && (
          <div>
            <label htmlFor="displayName" className="font-medium">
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
          <label htmlFor="email" className="font-medium">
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
          <label htmlFor="password" className="font-medium">
            {t("auth.fields.password")}
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={signup ? 10 : undefined}
            autoComplete={signup ? "new-password" : "current-password"}
            aria-describedby={signup ? "password-hint" : undefined}
            className={INPUT}
          />
          {signup && (
            <p id="password-hint" className="mt-1 text-sm text-muted">
              {t("auth.fields.passwordHint")}
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="text-danger">
            {t.dynamic(["auth", "errors", error], undefined, t("auth.errors.generic"))}
          </p>
        )}
        <Button type="submit" disabled={pending}>
          {t(signup ? "auth.signup.submit" : "auth.login.submit")}
        </Button>
      </form>
      <p className="mt-4 text-sm text-muted">
        {t(signup ? "auth.signup.haveAccount" : "auth.login.noAccount")}{" "}
        <Link href={signup ? "/login" : "/signup"} className="font-medium text-accent">
          {t(signup ? "auth.login.title" : "auth.signup.title")}
        </Link>
      </p>
      {isGuest ? (
        <p className="mt-4 border-t border-line pt-4 text-sm">
          <Link href="/" className="inline-flex min-h-11 items-center font-medium text-accent">
            {t("auth.guest.back")}
          </Link>
        </p>
      ) : (
        <GuestForm />
      )}
      <p className="mt-4 text-sm">
        <Link href="/privacy" className="inline-flex min-h-11 items-center text-muted underline">
          {t("privacy.title")}
        </Link>
      </p>
    </Card>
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
