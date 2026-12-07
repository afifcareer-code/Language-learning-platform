import Link from "next/link";
import { KanjiStrokePreview } from "@/features/practice/KanjiStrokePreview";
import {
  getJapaneseDataset,
  type KanjiData,
} from "@/languages/japanese/content";
import { createTranslator, pickLocalized } from "@/localization/translator";
import { getLearningContext } from "@/server/services/learning-context";

export const dynamic = "force-dynamic";

export default async function KanjiReferencePage() {
  const ctx = await getLearningContext();
  const t = createTranslator(ctx.locale);
  const ds = getJapaneseDataset();
  const allKanji = ds.itemsByType.get("ja.kanji") ?? [];

  const n5Kanji = allKanji.filter(
    (k) => (k.data as unknown as KanjiData).level === "n5",
  );
  const n4Kanji = allKanji.filter(
    (k) => (k.data as unknown as KanjiData).level === "n4",
  );

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/learn"
          className="text-sm font-medium text-teal-700 hover:underline dark:text-teal-400"
        >
          ← {t.t("dashboard.viewPath")}
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          {t.t("learning.kanji.title")}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {t.t("learning.kanji.description")}
        </p>
      </div>

      {[
        { label: "N5", items: n5Kanji },
        { label: "N4", items: n4Kanji },
      ].map((group) => (
        <section key={group.label} className="space-y-4">
          <h2 className="text-xl font-bold">
            {t.t("learning.kanji.level", {
              level: group.label,
              count: group.items.length,
            })}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {group.items.map((item) => {
              const k = item.data as unknown as KanjiData;
              return (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
                >
                  <div>
                    <div className="text-3xl font-bold">{k.character}</div>
                    <div className="mt-1 text-sm font-semibold">
                      {pickLocalized(k.meanings, ctx.locale)}
                    </div>
                    <div className="mt-2 space-y-0.5 text-xs text-[var(--text-muted)]">
                      <div>
                        {t.t("learning.kanji.onyomi")}:{" "}
                        {k.onyomi.join(", ") || "—"}
                      </div>
                      <div>
                        {t.t("learning.kanji.kunyomi")}:{" "}
                        {k.kunyomi.join(", ") || "—"}
                      </div>
                      <div>
                        {t.t("learning.kanji.strokes")}: {k.strokeCount}
                      </div>
                    </div>
                  </div>
                  {k.strokes.length > 0 && (
                    <KanjiStrokePreview
                      character={k.character}
                      strokes={k.strokes}
                      replayLabel={t.t("practice.writing.replay")}
                      titleLabel={t.t("practice.writing.strokeOrder")}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <p className="text-xs text-[var(--text-muted)]">
        {t.t("learning.kanji.credit")}
      </p>
    </div>
  );
}
