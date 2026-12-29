import type { ReactNode } from "react";
import Link from "next/link";
import { LogoMark } from "@/components/logo";
import { logOut } from "@/features/auth/actions";
import { UiLocaleSwitcher } from "@/features/shell/ui-locale-switcher";
import { getI18n } from "@/localization/server";
import { accountEmailForLearner } from "@/server/auth/accounts";
import { getContextOrNull } from "@/server/context";
import { readEnv } from "@/server/env";

/** A quiet shell for choosing what to learn: brand, account status, and interface language. */
export default async function OnboardingLayout({ children }: { children: ReactNode }) {
  const [{ db, learner }, { t }] = await Promise.all([getContextOrNull(), getI18n()]);
  const authEnabled = readEnv().AUTH_MODE === "accounts";
  const accountEmail = authEnabled && learner ? await accountEmailForLearner(db, learner.id) : null;
  const initial = (learner?.displayName || accountEmail || "U").slice(0, 1).toUpperCase();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4 md:px-8 md:py-6">
        <Link href="/" className="flex items-center gap-3 font-semibold">
          <LogoMark />
          <span>{t("common.appName")}</span>
        </Link>
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {authEnabled && learner ? (
            <div className="flex items-center gap-2 rounded-full border border-line bg-surface px-2.5 py-1 text-xs">
              <span
                aria-hidden="true"
                className="flex size-6 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent"
              >
                {initial}
              </span>
              <span className="max-w-[160px] truncate font-medium text-ink sm:max-w-[220px]" title={accountEmail ?? learner.displayName}>
                {accountEmail ?? learner.displayName}
              </span>
              <form action={logOut}>
                <button
                  type="submit"
                  className="ml-1 rounded-full bg-sunken px-2.5 py-1 font-medium text-ink transition-colors hover:bg-line"
                >
                  {t("auth.account.logout")}
                </button>
              </form>
            </div>
          ) : authEnabled ? (
            <Link
              href="/login"
              className="rounded-xl border border-line bg-surface px-3.5 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-sunken"
            >
              {t("auth.login.title")}
            </Link>
          ) : null}
          <UiLocaleSwitcher />
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 md:px-8">{children}</main>
    </div>
  );
}
