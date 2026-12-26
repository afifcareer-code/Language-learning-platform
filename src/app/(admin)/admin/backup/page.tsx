import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { BackupPanel } from "@/features/admin/backup-panel";
import { getI18n } from "@/localization/server";
import { requireAdminPage } from "@/server/auth/admin";

export default async function AdminBackupPage() {
  await requireAdminPage();
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t("settings.backup.title")} description={t("settings.backup.description")} />
      <Card className="max-w-2xl">
        <BackupPanel />
      </Card>
    </>
  );
}
