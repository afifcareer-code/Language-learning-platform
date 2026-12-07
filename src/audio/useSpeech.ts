"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AudioStatus = "checking" | "ready" | "unavailable";

export function useSpeech() {
  const [hasSpeechVoice, setHasSpeechVoice] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("speechSynthesis" in window)) {
      setHasSpeechVoice(false);
      return;
    }

    const checkVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      const ja = voices.some((v) => v.lang.toLowerCase().startsWith("ja"));
      setHasSpeechVoice(ja || voices.length > 0);
    };

    checkVoices();
    window.speechSynthesis.addEventListener("voiceschanged", checkVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", checkVoices);
      audioRef.current?.pause();
      window.speechSynthesis.cancel();
    };
  }, []);

  const canPlay = useCallback(
    (audioUrl: string | null, speechText: string | null): AudioStatus => {
      if (audioUrl) return "ready";
      if (!speechText) return "unavailable";
      if (hasSpeechVoice === null) return "checking";
      return hasSpeechVoice ? "ready" : "unavailable";
    },
    [hasSpeechVoice],
  );

  const play = useCallback(
    (audioUrl: string | null, speechText: string | null) => {
      if (typeof window === "undefined") return;
      audioRef.current?.pause();
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }

      const fallbackSpeak = () => {
        if (!speechText || !("speechSynthesis" in window)) {
          setPlaying(false);
          return;
        }
        const utter = new SpeechSynthesisUtterance(speechText);
        utter.lang = "ja-JP";
        utter.rate = 0.9;
        const jaVoice = window.speechSynthesis
          .getVoices()
          .find((v) => v.lang.toLowerCase().startsWith("ja"));
        if (jaVoice) utter.voice = jaVoice;
        utter.onstart = () => setPlaying(true);
        utter.onend = () => setPlaying(false);
        utter.onerror = () => setPlaying(false);
        setPlaying(true);
        window.speechSynthesis.speak(utter);
      };

      if (audioUrl) {
        const audio = new Audio(audioUrl);
        audioRef.current = audio;
        audio.onplay = () => setPlaying(true);
        audio.onended = () => setPlaying(false);
        audio.onerror = () => fallbackSpeak();
        audio.play().catch(() => fallbackSpeak());
        return;
      }

      fallbackSpeak();
    },
    [],
  );

  return { canPlay, play, playing };
}
