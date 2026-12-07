"use client";

import { useEffect, useState } from "react";

export function KanjiStrokePreview({
  character,
  strokes,
  replayLabel,
  titleLabel,
}: {
  character: string;
  strokes: string[];
  replayLabel: string;
  titleLabel: string;
}) {
  const [visibleCount, setVisibleCount] = useState(strokes.length);
  const [animKey, setAnimKey] = useState(0);

  useEffect(() => {
    setVisibleCount(0);
    let idx = 0;
    const timer = window.setInterval(() => {
      idx++;
      setVisibleCount(idx);
      if (idx >= strokes.length) {
        window.clearInterval(timer);
      }
    }, 350);
    return () => window.clearInterval(timer);
  }, [strokes.length, animKey, character]);

  return (
    <div className="inline-flex flex-col items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3">
      <svg
        viewBox="0 0 109 109"
        className="h-28 w-28 rounded-lg bg-[var(--surface)] p-1"
        role="img"
        aria-label={titleLabel}
      >
        <line
          x1="54.5"
          y1="0"
          x2="54.5"
          y2="109"
          stroke="currentColor"
          strokeDasharray="3 3"
          className="text-stone-300 dark:text-stone-700"
          strokeWidth="0.7"
        />
        <line
          x1="0"
          y1="54.5"
          x2="109"
          y2="54.5"
          stroke="currentColor"
          strokeDasharray="3 3"
          className="text-stone-300 dark:text-stone-700"
          strokeWidth="0.7"
        />
        {strokes.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={
              i < visibleCount
                ? i === visibleCount - 1
                  ? "text-teal-700 dark:text-teal-400"
                  : "text-[var(--text)]"
                : "text-stone-200 dark:text-stone-800"
            }
          />
        ))}
      </svg>
      <button
        type="button"
        onClick={() => setAnimKey((k) => k + 1)}
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
      >
        {replayLabel}
      </button>
    </div>
  );
}
