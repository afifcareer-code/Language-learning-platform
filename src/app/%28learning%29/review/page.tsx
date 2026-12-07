import Link from "next/link";
import { MasteryBadge } from "@/components/MasteryBadge";
import { createTranslator } from "@/localization/translator";
import { getStore } from "@/server/db/store";
import { getLearningContext } from "@/server/services/learning-context";
import { getItemLabel, getMasteryStateMap } from "@/server/services/overview";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const ctx = await getLearningContext();
  const t = createTranslator(ctx.locale);
  const store = getStore();
  const now = Date.now();
  const masteryMap = getMasteryStateMap(now);

  const due = Object.values(store.reviewSchedule)
    .filter((r) => r.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t.t("review.title")}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {t.t("review.description")}
        </p>
      </div>

      {due.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-sm">
          <h2 className="text-lg font-semibold">{t.t("review.nothingDue")}</h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {t.t("review.nothingDueHint")}
          </p>
          <Link
            href="/learn"
            className="mt-4 inline-block rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
          >
            {t.t("common.nav.learn")}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <div className="text-lg font-bold">
              {t.plural("review.due", due.length)}
            </div>
            <Link
              href="/practice/session?kind=review"
              className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              {t.t("review.start")}
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {due.slice(0, 24).map((r) => {
              const k = `${r.contentItemId}::${r.skill}`;
              const state = masteryMap.get(k) ?? "not_started";
              return (
                <div
                  key={k}
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
                >
                  <div>
                    <div className="font-bold">
                      {getItemLabel(r.contentItemId, ctx.locale)}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">{r.skill}</div>
                  </div>
                  <MasteryBadge
                    state={state}
                    label={t.t(`common.mastery.${state}`)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
