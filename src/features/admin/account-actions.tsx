"use client";

import { useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/localization/client";
import { changeAccount, type AccountChange, type AccountChangeState } from "./actions";

function ChangeForm({
  accountId,
  change,
  submit,
  children,
}: {
  accountId: string;
  change: AccountChange;
  submit: string;
  children?: ReactNode;
}) {
  const t = useT();
  const [state, action, pending] = useActionState<AccountChangeState, FormData>(changeAccount, {});
  return (
    <form action={action} className="mt-3">
      <input type="hidden" name="accountId" value={accountId} />
      <input type="hidden" name="change" value={change} />
      {children}
      <Button type="submit" variant="secondary" disabled={pending}>
        {submit}
      </Button>
      {state.done && (
        <p role="status" className="mt-2 text-sm text-success">
          {t(`admin.account.done.${state.done}`)}
        </p>
      )}
      {state.error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {t(`admin.account.errors.${state.error}`)}
        </p>
      )}
    </form>
  );
}

export function SignOutForm({ accountId }: { accountId: string }) {
  const t = useT();
  return <ChangeForm accountId={accountId} change="sessions" submit={t("admin.account.signOut")} />;
}

export function PasswordForm({ accountId }: { accountId: string }) {
  const t = useT();
  return (
    <ChangeForm accountId={accountId} change="password" submit={t("admin.account.passwordSubmit")}>
      <label htmlFor="new-password" className="text-sm font-medium">
        {t("admin.account.password")}
      </label>
      {/* Shown as typed: the admin has to pass it on. */}
      <input
        id="new-password"
        name="password"
        type="text"
        required
        minLength={10}
        maxLength={200}
        autoComplete="off"
        spellCheck={false}
        className="mt-1 mb-3 block min-h-12 w-full max-w-sm rounded-xl border border-line bg-paper px-4 outline-none focus:border-accent"
      />
    </ChangeForm>
  );
}

export function RoleForm({ accountId, isAdmin }: { accountId: string; isAdmin: boolean }) {
  const t = useT();
  return (
    <ChangeForm
      accountId={accountId}
      change="role"
      submit={t(isAdmin ? "admin.account.removeAdmin" : "admin.account.makeAdmin")}
    >
      <input type="hidden" name="role" value={isAdmin ? "learner" : "admin"} />
    </ChangeForm>
  );
}
