import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Table, Td, Th } from "@/features/admin/table";
import { getI18n } from "@/localization/server";
import { requireAdminPage } from "@/server/auth/admin";
import { getDb } from "@/server/db/client";
import { ACCOUNT_FILTERS, listAccounts, type AccountFilter } from "@/server/services/admin";
import { cn } from "@/shared/cn";

function accountsUrl(filter: AccountFilter, search: string, page = 1): string {
  const params = new URLSearchParams();
  if (filter !== "registered") params.set("filter", filter);
  if (search) params.set("q", search);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/accounts?${query}` : "/admin/accounts";
}

export default async function AdminAccountsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { accountId: me } = await requireAdminPage();
  const { locale, t } = await getI18n();
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.slice(0, 100) : "";
  const filter = ACCOUNT_FILTERS.find((f) => f === params.filter) ?? "registered";
  const { accounts, total, page, pages } = await listAccounts(getDb(), locale, {
    filter,
    search,
    page: Number(params.page) || 1,
  });
  return (
    <>
      <PageHeader title={t("admin.nav.accounts")} />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex gap-1">
            {ACCOUNT_FILTERS.map((f) => (
              <Link
                key={f}
                href={accountsUrl(f, search)}
                aria-current={f === filter ? "true" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-medium",
                  f === filter ? "bg-accent-soft text-accent" : "text-muted hover:bg-sunken hover:text-ink",
                )}
              >
                {t(`admin.accounts.filters.${f}`)}
              </Link>
            ))}
          </div>
          <form action="/admin/accounts" className="flex w-full gap-2 sm:w-auto">
            {filter !== "registered" && <input type="hidden" name="filter" value={filter} />}
            <input
              type="search"
              name="q"
              defaultValue={search}
              aria-label={t("admin.accounts.search")}
              placeholder={t("admin.accounts.search")}
              className="min-h-12 min-w-0 flex-1 rounded-xl border border-line bg-paper px-4 outline-none focus:border-accent sm:w-64"
            />
            <Button type="submit" variant="secondary">
              {t("admin.accounts.submit")}
            </Button>
          </form>
        </div>
        <p className="mt-4 text-sm text-muted">{t("admin.accounts.count", { count: total })}</p>
        {accounts.length === 0 ? (
          <p className="mt-4">{t("admin.accounts.empty")}</p>
        ) : (
          <Table className="mt-2">
            <thead>
              <tr>
                <Th>{t("admin.accounts.name")}</Th>
                <Th>{t("admin.accounts.level")}</Th>
                <Th className="text-right">{t("admin.accounts.answers")}</Th>
                <Th>{t("admin.accounts.lastActive")}</Th>
                <Th>{t("admin.accounts.joined")}</Th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => (
                <tr key={account.id}>
                  <Td>
                    <Link href={`/admin/accounts/${account.id}`} className="font-medium text-accent">
                      {account.name}
                    </Link>
                    {(account.role === "admin" || account.id === me) && (
                      <span className="ml-2 text-muted">
                        {[
                          account.role === "admin" && t("admin.accounts.roles.admin"),
                          account.id === me && t("admin.accounts.you"),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                    {account.email && <span className="block text-muted">{account.email}</span>}
                  </Td>
                  <Td className="whitespace-nowrap">{account.level ?? t("admin.accounts.noLevel")}</Td>
                  <Td className="text-right tabular-nums">{t.number(account.answers)}</Td>
                  <Td className="whitespace-nowrap">
                    {account.lastActiveAt ? t.relativeTime(account.lastActiveAt) : t("admin.accounts.never")}
                  </Td>
                  <Td className="whitespace-nowrap">{t.date(account.createdAt, { dateStyle: "medium" })}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {pages > 1 && (
          <div className="mt-4 flex items-center justify-between gap-4">
            {page > 1 ? (
              <ButtonLink href={accountsUrl(filter, search, page - 1)} variant="secondary">
                {t("admin.accounts.previous")}
              </ButtonLink>
            ) : (
              <span />
            )}
            <span className="text-sm text-muted">{t("admin.accounts.page", { page, pages })}</span>
            {page < pages ? (
              <ButtonLink href={accountsUrl(filter, search, page + 1)} variant="secondary">
                {t("admin.accounts.next")}
              </ButtonLink>
            ) : (
              <span />
            )}
          </div>
        )}
      </Card>
    </>
  );
}
