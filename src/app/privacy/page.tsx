import type { Metadata } from "next";
import Link from "next/link";
import { LogoMark } from "@/components/logo";
import { getI18n } from "@/localization/server";

const CONTACT = "afif.career@gmail.com";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("privacy.title") };
}

/** Public, also when signed out: Google shows this address when someone signs in with Google. */
export default async function PrivacyPage() {
  const { t } = await getI18n();
  const sections = [
    { title: t("privacy.google.title"), body: [t("privacy.google.body"), t("privacy.google.never")] },
    { title: t("privacy.platform.title"), body: [t("privacy.platform.body")] },
    { title: t("privacy.sharing.title"), body: [t("privacy.sharing.body")] },
    { title: t("privacy.choices.title"), body: [t("privacy.choices.body", { email: CONTACT })] },
  ];
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-16 md:px-8">
      <header className="flex items-center justify-between gap-3 py-4 md:py-6">
        <span className="flex items-center gap-3 font-semibold">
          <LogoMark />
          {t("common.appName")}
        </span>
        <Link href="/" className="inline-flex min-h-11 items-center text-sm font-medium text-accent">
          {t("privacy.back")}
        </Link>
      </header>
      <main>
        <h1 className="text-2xl font-semibold md:text-3xl">{t("privacy.title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("privacy.updated")}</p>
        <p className="mt-5">{t("privacy.intro")}</p>
        {sections.map((section) => (
          <section key={section.title} className="mt-8">
            <h2 className="text-lg font-semibold">{section.title}</h2>
            {section.body.map((text) => (
              <p key={text} className="mt-2">
                {text}
              </p>
            ))}
          </section>
        ))}
      </main>
    </div>
  );
}
