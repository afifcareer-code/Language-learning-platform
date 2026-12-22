"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GuidanceStage, Stroke } from "@/handwriting/engine";

export function measureGlyphShapeScore(
  strokes: Stroke[],
  width: number,
  height: number,
  modelText: string,
): number | null {
  if (typeof document === "undefined" || strokes.length === 0 || !modelText) {
    return null;
  }
  try {
    const size = 96;
    const userCanvas = document.createElement("canvas");
    userCanvas.width = size;
    userCanvas.height = size;
    const uCtx = userCanvas.getContext("2d");

    const refCanvas = document.createElement("canvas");
    refCanvas.width = size;
    refCanvas.height = size;
    const rCtx = refCanvas.getContext("2d");

    if (!uCtx || !rCtx) return null;

    uCtx.strokeStyle = "#000";
    uCtx.lineWidth = 7;
    uCtx.lineCap = "round";
    uCtx.lineJoin = "round";
    for (const stroke of strokes) {
      if (stroke.length === 0) continue;
      uCtx.beginPath();
      uCtx.moveTo((stroke[0].x / width) * size, (stroke[0].y / height) * size);
      for (let i = 1; i < stroke.length; i++) {
        uCtx.lineTo((stroke[i].x / width) * size, (stroke[i].y / height) * size);
      }
      uCtx.stroke();
    }

    rCtx.fillStyle = "#000";
    rCtx.textAlign = "center";
    rCtx.textBaseline = "middle";
    rCtx.font = `${Math.round(size * 0.72)}px "Hiragino Sans", "Noto Sans JP", sans-serif`;
    rCtx.fillText(modelText, size / 2, size / 2 + 2);

    const uData = uCtx.getImageData(0, 0, size, size).data;
    const rData = rCtx.getImageData(0, 0, size, size).data;

    let userPixels = 0;
    let refPixels = 0;
    let overlap = 0;

    for (let i = 3; i < uData.length; i += 4) {
      const u = uData[i] > 40;
      const r = rData[i] > 40;
      if (u) userPixels++;
      if (r) refPixels++;
      if (u && r) overlap++;
    }

    if (refPixels < 15 || userPixels < 10) return null;
    const precision = overlap / userPixels;
    const recall = overlap / refPixels;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    return Math.round(Math.min(1, f1 * 1.35) * 100) / 100;
  } catch {
    return null;
  }
}

export function HandwritingCanvas({
  width = 280,
  height = 280,
  modelCharacter,
  guidanceStage = "full_example",
  strokes,
  onChange,
  canvasLabel,
  undoLabel,
  clearLabel,
  showHintLabel,
}: {
  width?: number;
  height?: number;
  modelCharacter?: string;
  guidanceStage?: GuidanceStage;
  strokes: Stroke[];
  onChange: (next: Stroke[]) => void;
  canvasLabel: string;
  undoLabel: string;
  clearLabel: string;
  showHintLabel?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const [hintOpen, setHintOpen] = useState(false);

  const draw = useCallback(
    (currentActive?: Stroke | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Subtle practice grid
      ctx.save();
      ctx.strokeStyle = "rgba(120, 113, 108, 0.22)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, height);
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
      ctx.restore();

      // Guidance character
      const effectiveStage = hintOpen ? "faded_example" : guidanceStage;
      if (modelCharacter && effectiveStage !== "recall") {
        ctx.save();
        const alpha =
          effectiveStage === "full_example"
            ? 0.22
            : effectiveStage === "faded_example"
              ? 0.1
              : 0.04;
        ctx.fillStyle = `rgba(120, 113, 108, ${alpha})`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const fontSize =
          modelCharacter.length > 3
            ? Math.round(height * 0.22)
            : modelCharacter.length > 1
              ? Math.round(height * 0.36)
              : Math.round(height * 0.72);
        ctx.font = `${fontSize}px "Hiragino Sans", "Noto Sans JP", sans-serif`;
        ctx.fillText(modelCharacter, width / 2, height / 2 + 4);
        ctx.restore();
      }

      const allStrokes = currentActive ? [...strokes, currentActive] : strokes;
      const isDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
      ctx.strokeStyle = isDark ? "#fafaf9" : "#1c1917";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (const stroke of allStrokes) {
        if (stroke.length === 0) continue;
        if (stroke.length === 1) {
          ctx.fillStyle = ctx.strokeStyle;
          ctx.beginPath();
          ctx.arc(stroke[0].x, stroke[0].y, 3.5, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        for (let i = 1; i < stroke.length; i++) {
          const prev = stroke[i - 1];
          const curr = stroke[i];
          const pressure = curr.p && curr.p > 0 ? curr.p : 0.5;
          ctx.lineWidth = 4 + pressure * 4;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
      }
    },
    [width, height, modelCharacter, guidanceStage, hintOpen, strokes],
  );

  useEffect(() => {
    draw();
  }, [draw]);

  const toPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * width * 10) / 10,
      y: Math.round(((e.clientY - rect.top) / rect.height) * height * 10) / 10,
      t: Date.now(),
      p: e.pressure || 0.5,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toPoint(e);
    activeStrokeRef.current = [pt];
    draw(activeStrokeRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    activeStrokeRef.current.push(toPoint(e));
    draw(activeStrokeRef.current);
  };

  const finishStroke = () => {
    if (!activeStrokeRef.current) return;
    const completed = activeStrokeRef.current;
    activeStrokeRef.current = null;
    onChange([...strokes, completed]);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas
        ref={canvasRef}
        aria-label={canvasLabel}
        style={{ width, height, touchAction: "none" }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        className="cursor-crosshair rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] shadow-inner"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={strokes.length === 0}
          onClick={() => onChange(strokes.slice(0, -1))}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)] disabled:opacity-40"
        >
          {undoLabel}
        </button>
        <button
          type="button"
          disabled={strokes.length === 0}
          onClick={() => onChange([])}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)] disabled:opacity-40"
        >
          {clearLabel}
        </button>
        {showHintLabel && guidanceStage === "recall" && modelCharacter && (
          <button
            type="button"
            onClick={() => setHintOpen((v) => !v)}
            className="rounded-lg border border-teal-700/40 px-3 py-1.5 text-xs font-medium text-teal-800 dark:text-teal-300"
          >
            {showHintLabel}
          </button>
        )}
      </div>
    </div>
  );
}
