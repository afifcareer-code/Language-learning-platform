import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Table, Td, Th } from "@/features/admin/table";
import { languageName, skillLabel } from "@/localization/labels";
import { getI18n } from "@/localization/server";
import { requireAdminPage } from "@/server/auth/admin";
import { getDb } from "@/server/db/client";
import { getContentReport } from "@/server/services/admin";

export default async function AdminContentPage() {
  await requireAdminPage();
  const { locale, t } = await getI18n();
  const report = await getContentReport(getDb(), locale);
  const planned = report.languages.filter((l) => l.status !== "available");
  return (
    <>
      <PageHeader title={t("admin.nav.content")} />
      <div className="grid grid-cols-1 gap-4 md:gap-6">
        {report.languages
          .filter((l) => l.status === "available")
          .map((language) => (
            <Card key={language.code} aria-labelledby={`language-${language.code}`}>
              <h2 id={`language-${language.code}`} className="text-lg font-semibold">
                {languageName(t, language.code)} · <span lang={language.code}>{language.nativeName}</span>
              </h2>
              <Table className="mt-3">
                <thead>
                  <tr>
                    <Th>{t("admin.content.level")}</Th>
                    <Th className="text-right">{t("admin.content.lessons")}</Th>
                    <Th className="text-right">{t("admin.content.items")}</Th>
                    <Th className="text-right">{t("admin.content.learners")}</Th>
                  </tr>
                </thead>
                <tbody>
                  {report.levels
                    .filter((level) => level.languageCode === language.code)
                    .map((level) => (
                      <tr key={level.id}>
                        <Td>
                          {level.title}
                          {level.lessons === 0 && (
                            <span className="ml-2 text-muted">{t("admin.content.empty")}</span>
                          )}
                        </Td>
                        <Td className="text-right tabular-nums">{t.number(level.lessons)}</Td>
                        <Td className="text-right tabular-nums">{t.number(level.items)}</Td>
                        <Td className="text-right tabular-nums">{t.number(level.learners)}</Td>
                      </tr>
                    ))}
                </tbody>
              </Table>
              {planned.length > 0 && (
                <p className="mt-4 text-sm text-muted">
                  {t("admin.content.comingSoon")}: {planned.map((l) => languageName(t, l.code)).join(", ")}
                </p>
              )}
            </Card>
          ))}
        <Card aria-labelledby="hardest-title">
          <h2 id="hardest-title" className="text-lg font-semibold">
            {t("admin.content.hardest")}
          </h2>
          <p className="mt-1 text-sm text-muted">{t("admin.content.hardestHint")}</p>
          {report.hardest.length === 0 ? (
            <p className="mt-4">{t("admin.content.noHardest")}</p>
          ) : (
            <Table className="mt-3">
              <thead>
                <tr>
                  <Th>{t("admin.content.item")}</Th>
                  <Th>{t("admin.content.skill")}</Th>
                  <Th className="text-right">{t("admin.content.answers")}</Th>
                  <Th className="text-right">{t("admin.content.accuracy")}</Th>
                </tr>
              </thead>
              <tbody>
                {report.hardest.map((item) => (
                  <tr key={`${item.itemId}|${item.skill}`}>
                    <Td lang={item.skill.split(".")[0]} className="text-base">
                      {item.label}
                    </Td>
                    <Td>{skillLabel(t, item.skill)}</Td>
                    <Td className="text-right tabular-nums">{t.number(item.answers)}</Td>
                    <Td className="text-right tabular-nums">{t.percent(item.accuracy)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}
