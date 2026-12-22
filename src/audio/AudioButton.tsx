"use client";

import { useSpeech } from "@/audio/useSpeech";

export function AudioButton({
  audioUrl,
  speechText,
  label,
  playingLabel,
  size = "md",
  onUnavailable,
}: {
  audioUrl: string | null;
  speechText: string | null;
  label: string;
  playingLabel?: string;
  size?: "sm" | "md" | "lg";
  onUnavailable?: () => void;
}) {
  const { canPlay, play, playing } = useSpeech();
  const status = canPlay(audioUrl, speechText);

  if (status === "unavailable") {
    if (onUnavailable) onUnavailable();
    return null;
  }

  const sizeClass =
    size === "lg"
      ? "px-6 py-3.5 text-base font-semibold rounded-xl"
      : size === "sm"
        ? "px-2.5 py-1 text-xs font-medium rounded-lg"
        : "px-4 py-2 text-sm font-medium rounded-xl";

  return (
    <button
      type="button"
      onClick={() => play(audioUrl, speechText)}
      aria-label={label}
      className={`inline-flex items-center gap-2 border border-teal-700/30 bg-teal-700 text-white shadow-sm transition hover:bg-teal-800 active:scale-[0.99] dark:border-teal-400/30 dark:bg-teal-600 dark:hover:bg-teal-500 ${sizeClass}`}
    >
      <svg
        className={size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5"}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
      </svg>
      <span>{playing && playingLabel ? playingLabel : label}</span>
    </button>
  );
}
