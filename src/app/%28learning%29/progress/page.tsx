import Link from "next/link";
import { MasteryBadge } from "@/components/MasteryBadge";
import type { MasteryState } from "@/core/learning/types";
import { getJapaneseDataset, type KanaData } from "@/languages/japanese/content";
import { createTranslator } from "@/localization/translator";
import { getStore } from "@/server/db/store";
import { getLearningContext } from "@/server/services/learning-context";
import { getItemLabel, getMasteryStateMap } from "@/server/services/overview";

export const dynamic = "force-dynamic";

const CELL_STYLES: Record<MasteryState, string> = {
  not_started: "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]",
  learning: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200",
  practicing: "border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200",
  proficient: "border-teal-300 bg-teal-50 text-teal-900 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200",
  mastered: "border-emerald-400 bg-emerald-100 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-200",
  needs_review: "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200",
};

export default async function ProgressPage() {
  const ctx = await getLearningContext();
  const t = createTranslator(ctx.locale);
  const ds = getJapaneseDataset();
  const store = getStore();
  const masteryMap = getMasteryStateMap();

  const kanaItems = ds.itemsByType.get("ja.kana") ?? [];
  const hiragana = kanaItems
    .filter((i) => (i.data as unknown as KanaData).script === "hiragana")
    .slice(0, 46);
  const katakana = kanaItems
    .filter((i) => (i.data as unknown as KanaData).script === "katakana")
    .slice(0, 46);

  const confusions = Object.values(store.confusionPairs).sort(
    (a, b) => b.errors - a.errors,
  );
  const recentAttempts = [...store.attempts].reverse().slice(0, 25);

  const bestKanaState = (itemId: string): MasteryState => {
    const skills = ["ja.kana.recognition", "ja.kana.reading", "ja.kana.writing"];
    const order: MasteryState[] = [
      "mastered",
      "proficient",
      "practicing",
      "learning",
      "needs_review",
      "not_started",
    ];
    for (const s of order) {
      if (skills.some((sk) => masteryMap.get(`${itemId}::${sk}`) === s)) {
        return s;
      }
    }
    return "not_started";
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t.t("progress.title")}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {t.t("progress.description")}
        </p>
      </div>

      {/* Kana mastery grids */}
      <div className="grid gap-6 lg:grid-cols-2">
        {[
          { title: "Hiragana", items: hiragana },
          { title: "Katakana", items: katakana },
        ].map((grid) => (
          <section
            key={grid.title}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
          >
            <h2 className="mb-3 text-base font-bold">{grid.title}</h2>
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
              {grid.items.map((item) => {
                const k = item.data as unknown as KanaData;
                const state = bestKanaState(item.id);
                return (
                  <div
                    key={item.id}
                    title={`${k.kana} (${k.romaji}) · ${t.t(`common.mastery.${state}`)}`}
                    className={`flex flex-col items-center rounded-lg border py-2 text-center ${CELL_STYLES[state]}`}
                  >
                    <span className="text-lg font-bold">{k.kana}</span>
                    <span className="text-[10px] opacity-80">{k.romaji}</span>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Confusion pairs */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
        <h2 className="text-base font-bold">{t.t("progress.confusion.title")}</h2>
        {confusions.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            {t.t("progress.confusion.empty")}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {confusions.map((cp) => (
              <li
                key={cp.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--surface-muted)] p-3"
              >
                <div className="flex items-center gap-3">
                  <span className="text-lg font-bold">
                    {getItemLabel(cp.itemAId, ctx.locale)} ↔{" "}
                    {getItemLabel(cp.itemBId, ctx.locale)}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {t.plural("progress.confusion.errors", cp.errors)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-md bg-[var(--surface)] px-2 py-0.5 text-xs font-medium">
                    {t.t(`progress.confusion.status.${cp.status}`)}
                  </span>
                  {cp.status !== "resolved" && (
                    <Link
                      href={`/practice/session?kind=confusion&a=${encodeURIComponent(cp.itemAId)}&b=${encodeURIComponent(cp.itemBId)}`}
                      className="rounded-lg bg-teal-700 px-3 py-1 text-xs font-semibold text-white"
                    >
                      {t.t("progress.confusion.practice")}
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Learning history */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
        <h2 className="text-base font-bold">{t.t("progress.history")}</h2>
        {recentAttempts.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            {t.t("progress.noAttempts")}
          </p>
        ) : (
          <div className="mt-3 divide-y divide-[var(--border)]">
            {recentAttempts.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
              >
                <div>
                  <span className="font-semibold">
                    {getItemLabel(a.contentItemId, ctx.locale)}
                  </span>
                  <span className="ml-2 text-xs text-[var(--text-muted)]">
                    {a.skill} · {t.t(`progress.modes.${a.mode}`)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <MasteryBadge
                    state={a.correct ? "proficient" : "needs_review"}
                    label={
                      a.correct
                        ? t.t("progress.correct")
                        : t.t("progress.missed")
                    }
                  />
                  <span className="text-xs text-[var(--text-muted)]">
                    {new Date(a.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
