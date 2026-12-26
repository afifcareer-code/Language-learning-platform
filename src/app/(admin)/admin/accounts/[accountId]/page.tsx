import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PasswordForm, RoleForm, SignOutForm } from "@/features/admin/account-actions";
import { masteryLabels } from "@/localization/labels";
import { getI18n } from "@/localization/server";
import { requireAdminPage } from "@/server/auth/admin";
import { getDb } from "@/server/db/client";
import { getAccountDetail } from "@/server/services/admin";

export default async function AdminAccountPage({ params }: { params: Promise<{ accountId: string }> }) {
  const { accountId: me } = await requireAdminPage();
  const { locale, t } = await getI18n();
  const account = await getAccountDetail(getDb(), (await params).accountId, locale);
  if (!account) notFound();
  const labels = masteryLabels(t);
  const facts = [
    [t("admin.accounts.level"), account.level ?? t("admin.accounts.noLevel")],
    [t("admin.accounts.answers"), t.number(account.answers)],
    [t("admin.account.accuracy"), account.accuracy === null ? "–" : t.percent(account.accuracy)],
    [
      t("admin.accounts.lastActive"),
      account.lastActiveAt ? t.relativeTime(account.lastActiveAt) : t("admin.accounts.never"),
    ],
    [t("admin.accounts.joined"), t.date(account.createdAt, { dateStyle: "medium" })],
    [t("admin.account.devices"), t.number(account.activeSessions)],
  ];
  return (
    <>
      <Link
        href="/admin/accounts"
        className="inline-flex min-h-11 items-center text-sm font-medium text-accent"
      >
        {t("admin.account.back")}
      </Link>
      <PageHeader
        title={account.name}
        description={[account.email, t(`admin.accounts.roles.${account.role}`)].filter(Boolean).join(" · ")}
      />
      <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
        <Card aria-labelledby="progress-title" className="self-start">
          <h2 id="progress-title" className="text-lg font-semibold">
            {t("admin.account.progress")}
          </h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
            {facts.map(([term, value]) => (
              <div key={term}>
                <dt className="text-sm text-muted">{term}</dt>
                <dd className="mt-0.5 font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {account.mastery.length === 0 ? (
            <p className="mt-5 text-sm text-muted">{t("admin.account.noProgress")}</p>
          ) : (
            <>
              <h3 className="mt-6 text-sm text-muted">{t("admin.account.mastery")}</h3>
              <ul className="mt-1 divide-y divide-line text-sm">
                {account.mastery.map(({ state, items }) => (
                  <li key={state} className="flex justify-between py-2">
                    <span>{labels[state]}</span>
                    <span className="tabular-nums">{t.number(items)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
        {account.role === "guest" ? (
          <Card>
            <p className="text-sm text-muted">{t("admin.account.guestNote")}</p>
          </Card>
        ) : (
          <div className="grid content-start gap-4 md:gap-6">
            <Card aria-labelledby="password-title">
              <h2 id="password-title" className="text-lg font-semibold">
                {t("admin.account.passwordTitle")}
              </h2>
              <p className="mt-1 text-sm text-muted">{t("admin.account.passwordHint")}</p>
              <PasswordForm accountId={account.id} />
            </Card>
            <Card aria-labelledby="sessions-title">
              <h2 id="sessions-title" className="text-lg font-semibold">
                {t("admin.account.devices")}
              </h2>
              <p className="mt-1 text-sm text-muted">{t("admin.account.signOutHint")}</p>
              <SignOutForm accountId={account.id} />
            </Card>
            <Card aria-labelledby="role-title">
              <h2 id="role-title" className="text-lg font-semibold">
                {t("admin.account.roleTitle")}
              </h2>
              {account.id === me ? (
                <p className="mt-1 text-sm text-muted">{t("admin.account.self")}</p>
              ) : (
                <>
                  <p className="mt-1 text-sm text-muted">
                    {t(
                      account.role === "admin"
                        ? "admin.account.removeAdminHint"
                        : "admin.account.makeAdminHint",
                    )}
                  </p>
                  <RoleForm accountId={account.id} isAdmin={account.role === "admin"} />
                </>
              )}
            </Card>
          </div>
        )}
      </div>
    </>
  );
}
