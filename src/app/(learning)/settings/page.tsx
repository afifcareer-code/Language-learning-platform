import type { Metadata } from "next";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import Link from "next/link";
import { LOCALE_NAMES, LOCALES } from "@/localization/config";
import { languageName } from "@/localization/labels";
import { getI18n } from "@/localization/server";
import { getContext } from "@/server/context";
import { requireLearningContext } from "@/server/learning-context";
import { logOut } from "@/features/auth/actions";
import { accountEmailForLearner } from "@/server/auth/accounts";
import { saveSettings } from "./actions";
import { sessionAccount } from "@/server/auth/session";
import { readEnv } from "@/server/env";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("settings.title") };
}

export default async function SettingsPage() {
  const { db, learner } = await getContext();
  const role = readEnv().AUTH_MODE === "accounts" ? (await sessionAccount(db))?.role : undefined;
  const isAdmin = role === "admin";
  const isGuest = role === "guest";
  const accountEmail = isGuest ? null : await accountEmailForLearner(db, learner.id);
  const { locale, t } = await getI18n();
  const learning = await requireLearningContext();

  return (
    <>
      <PageHeader title={t("settings.title")} />
      <form action={saveSettings} className="grid max-w-2xl gap-4 md:gap-6">
        <Card>
          <fieldset>
            <legend className="text-lg font-semibold">{t("settings.language.title")}</legend>
            <p className="mt-1 text-sm text-muted">{t("settings.language.description")}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {LOCALES.map((l) => (
                <label
                  key={l}
                  className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 has-checked:border-accent has-checked:bg-accent-soft"
                >
                  <input
                    type="radio"
                    name="uiLocale"
                    value={l}
                    defaultChecked={l === locale}
                    className="size-5 accent-[var(--accent)]"
                  />
                  <span lang={l} className="font-medium">
                    {LOCALE_NAMES[l]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="mt-5 text-sm text-muted">
            {t("settings.learningLanguage")}:{" "}
            <span className="font-medium text-ink">
              {languageName(t, learning.language.code)} · {learning.language.nativeName} ·{" "}
              {learning.level.title}
            </span>{" "}
            <Link href="/languages" className="font-medium text-accent">
              {t("dashboard.change")}
            </Link>
          </p>
        </Card>

        <Card>
          <label htmlFor="displayName" className="text-lg font-semibold">
            {t("settings.name.label")}
          </label>
          <input
            id="displayName"
            name="displayName"
            defaultValue={learner.displayName}
            required
            maxLength={80}
            className="mt-3 min-h-12 w-full rounded-xl border border-line bg-paper px-4 outline-none focus:border-accent"
          />
        </Card>

        <div>
          <Button type="submit">{t("common.actions.save")}</Button>
        </div>
      </form>

      {isGuest && (
        <Card className="mt-6" aria-labelledby="guest-title">
          <h2 id="guest-title" className="text-lg font-semibold">
            {t("auth.guest.title")}
          </h2>
          <p className="mt-1 text-sm text-muted">{t("auth.guest.description")}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <ButtonLink href="/signup">{t("auth.signup.title")}</ButtonLink>
            <form action={logOut}>
              <Button type="submit" variant="secondary">
                {t("auth.guest.end")}
              </Button>
            </form>
          </div>
          <p className="mt-2 text-sm text-muted">{t("auth.guest.endHint")}</p>
        </Card>
      )}

      {accountEmail && (
        <Card className="mt-6" aria-labelledby="account-title">
          <h2 id="account-title" className="text-lg font-semibold">
            {t("auth.account.title")}
          </h2>
          <p className="mt-1 text-sm text-muted">{t("auth.account.signedInAs", { email: accountEmail })}</p>
          <form action={logOut} className="mt-3">
            <Button type="submit" variant="secondary">
              {t("auth.account.logout")}
            </Button>
          </form>
        </Card>
      )}

      {isAdmin && (
        <Card className="mt-6" aria-labelledby="admin-title">
          <h2 id="admin-title" className="text-lg font-semibold">
            {t("admin.title")}
          </h2>
          <p className="mt-1 text-sm text-muted">{t("admin.description")}</p>
          <ButtonLink href="/admin" variant="secondary" className="mt-4">
            {t("admin.open")}
          </ButtonLink>
        </Card>
      )}

      <Card className="mt-6" aria-labelledby="credits-title">
        <h2 id="credits-title" className="text-lg font-semibold">
          {t("settings.credits.title")}
        </h2>
        <p className="mt-1 text-sm text-muted">{t("settings.credits.audio")}</p>
        <a
          href="/audio/CREDITS.md"
          className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-accent"
        >
          {t("settings.credits.details")}
        </a>
        <p className="mt-4 text-sm text-muted">{t("settings.credits.content")}</p>
        <a
          href="https://tatoeba.org/"
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-accent"
        >
          {t("settings.credits.contentLink")}
        </a>
      </Card>
    </>
  );
}
