"use server";

import { redirect } from "next/navigation";
import {
  AccountError,
  createAccount,
  createGuest,
  deleteExpiredGuests,
  deleteGuest,
  tooManyAttempts,
  upgradeGuest,
  verifyCredentials,
} from "@/server/auth/accounts";
import { clientKey, endSession, sessionAccount, startSession } from "@/server/auth/session";
import { getI18n } from "@/localization/server";
import { getContextOrNull } from "@/server/context";
import { readEnv } from "@/server/env";

/** `fields` are returned on error so the form does not lose what was typed (never the password). */
export type AuthState = { error: string | null; fields?: { email: string; displayName: string } };

const text = (form: FormData, key: string) =>
  typeof form.get(key) === "string" ? (form.get(key) as string) : "";

const fieldsOf = (form: FormData) => ({ email: text(form, "email"), displayName: text(form, "displayName") });

function accountsEnabled(): boolean {
  return readEnv().AUTH_MODE === "accounts";
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  if (!accountsEnabled()) return { error: "disabled" };
  const { db } = await getContextOrNull();
  if (tooManyAttempts(`signup:${await clientKey()}`)) return { error: "too_many", fields: fieldsOf(form) };
  const input = {
    email: text(form, "email"),
    password: text(form, "password"),
    displayName: text(form, "displayName"),
  };
  try {
    const current = await sessionAccount(db);
    if (current?.role === "guest") {
      // Same account and learner, so the guest's progress carries over. A new session token
      // replaces the guest one.
      await upgradeGuest(db, current.accountId, input);
      await endSession(db);
      await startSession(db, current.accountId);
    } else {
      const { accountId } = await createAccount(db, input);
      await startSession(db, accountId);
    }
  } catch (error) {
    if (error instanceof AccountError) return { error: error.code, fields: fieldsOf(form) };
    throw error;
  }
  redirect("/languages");
}

export async function logIn(_: AuthState, form: FormData): Promise<AuthState> {
  if (!accountsEnabled()) return { error: "disabled" };
  const { db } = await getContextOrNull();
  const email = text(form, "email").trim().toLowerCase();
  if (tooManyAttempts(`login:${await clientKey()}:${email}`))
    return { error: "too_many", fields: fieldsOf(form) };
  const accountId = await verifyCredentials(db, email, text(form, "password"));
  if (!accountId) return { error: "invalid_credentials", fields: fieldsOf(form) };
  // Someone who tried the app as a guest and then logs in to their account leaves the guest behind.
  const current = await sessionAccount(db);
  await endSession(db);
  if (current?.role === "guest") await deleteGuest(db, current.accountId);
  await startSession(db, accountId);
  redirect("/dashboard");
}

/** Start without an account. Progress is tied to this browser until the guest signs up. */
export async function continueAsGuest(): Promise<AuthState> {
  if (!accountsEnabled()) return { error: "disabled" };
  const { db, learner } = await getContextOrNull();
  if (learner) redirect("/languages");
  if (tooManyAttempts(`guest:${await clientKey()}`)) return { error: "too_many" };
  const { t } = await getI18n();
  await deleteExpiredGuests(db);
  const { accountId } = await createGuest(db, t("auth.guest.name"));
  await startSession(db, accountId);
  redirect("/languages");
}

export async function logOut(): Promise<void> {
  const { db } = await getContextOrNull();
  const current = await sessionAccount(db);
  await endSession(db);
  // Without its session a guest can never be reached again, so its data is removed.
  if (current?.role === "guest") await deleteGuest(db, current.accountId);
  redirect("/login");
}
