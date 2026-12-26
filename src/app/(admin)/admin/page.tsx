import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { getI18n } from "@/localization/server";
import { requireAdminPage } from "@/server/auth/admin";
import { getDb } from "@/server/db/client";
import { getAdminOverview } from "@/server/services/admin";

export default async function AdminOverviewPage() {
  await requireAdminPage();
  const { t } = await getI18n();
  const data = await getAdminOverview(getDb());
  const { current, previous } = data;
  const ratio = (value: number | null) => (value === null ? t("admin.overview.none") : t.percent(value));
  const period = (value: string) => t("admin.overview.period", { previous: value });
  const tiles = [
    {
      title: t("admin.overview.accounts"),
      value: t.number(data.accounts),
      detail: t("admin.overview.accountsDetail", { new: data.newAccounts, admins: data.admins }),
    },
    {
      title: t("admin.overview.guests"),
      value: t.number(data.guests),
      detail: t("admin.overview.guestsDetail"),
    },
    {
      title: t("admin.overview.learners"),
      value: t.number(current.learners),
      detail: period(t.number(previous.learners)),
    },
    {
      title: t("admin.overview.answers"),
      value: t.number(current.answers),
      detail: period(t.number(previous.answers)),
    },
    {
      title: t("admin.overview.accuracy"),
      value: ratio(current.accuracy),
      detail: period(ratio(previous.accuracy)),
    },
  ];
  return (
    <>
      <PageHeader title={t("admin.nav.overview")} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((tile) => (
          <Card key={tile.title}>
            <CardTitle>{tile.title}</CardTitle>
            <p className="mt-2 text-3xl font-semibold tabular-nums">{tile.value}</p>
            <p className="mt-1 text-sm text-muted">{tile.detail}</p>
          </Card>
        ))}
      </div>
    </>
  );
}
