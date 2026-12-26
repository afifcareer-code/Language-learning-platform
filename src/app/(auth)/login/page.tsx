import type { Metadata } from "next";
import { AuthForm } from "@/features/auth/auth-form";
import { getI18n } from "@/localization/server";
import { googleClient, googleErrorFrom } from "@/server/auth/google";
import { getContextOrNull } from "@/server/context";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("auth.login.title") };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  // The layout only lets a signed-in learner through when it is a guest.
  const isGuest = (await getContextOrNull()).learner !== null;
  return (
    <AuthForm
      mode="login"
      isGuest={isGuest}
      google={googleClient() !== null}
      initialError={googleErrorFrom((await searchParams).error)}
    />
  );
}
