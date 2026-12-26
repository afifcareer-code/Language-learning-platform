"use server";

import { revalidatePath } from "next/cache";
import {
  AccountChangeRefused,
  endAccountSessions,
  resetAccountPassword,
  setAccountRole,
  type AccountChangeError,
} from "@/server/auth/accounts";
import { requireAdminPage } from "@/server/auth/admin";
import { getDb } from "@/server/db/client";

export type AccountChange = "role" | "password" | "sessions";
export type AccountChangeState = { done?: AccountChange; error?: AccountChangeError };

/** One form per change; `change` says which. Server actions are public, so the admin check is here. */
export async function changeAccount(_: AccountChangeState, form: FormData): Promise<AccountChangeState> {
  const admin = await requireAdminPage();
  const db = getDb();
  const accountId = String(form.get("accountId") ?? "");
  const change = form.get("change") as AccountChange;
  try {
    if (change === "role")
      await setAccountRole(
        db,
        admin.accountId,
        accountId,
        form.get("role") === "admin" ? "admin" : "learner",
      );
    else if (change === "password")
      await resetAccountPassword(db, accountId, String(form.get("password") ?? ""));
    else if (change === "sessions") await endAccountSessions(db, accountId);
    else return {};
  } catch (error) {
    if (error instanceof AccountChangeRefused) return { error: error.code };
    throw error;
  }
  revalidatePath("/admin", "layout");
  return { done: change };
}
