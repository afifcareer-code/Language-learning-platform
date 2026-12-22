import type { MasteryState } from "@/core/learning/types";

export interface StrokePoint {
  x: number;
  y: number;
  t?: number;
  p?: number;
}

export type Stroke = StrokePoint[];

export type GuidanceStage =
  | "full_example"
  | "faded_example"
  | "minimal_hint"
  | "recall";

export type WritingQuality =
  | "excellent"
  | "good"
  | "needs_improvement"
  | "incorrect";

export interface WritingCheck {
  id: "stroke-count";
  passed: boolean;
  actual: number;
  expected: number[];
}

export interface WritingAnalysis {
  checks: WritingCheck[];
  shapeScore: number | null;
  quality: WritingQuality;
  selfAssessment: "correct" | "incorrect";
}

export function guidanceForMastery(state: MasteryState): GuidanceStage {
  switch (state) {
    case "not_started":
    case "learning":
      return "full_example";
    case "practicing":
      return "faded_example";
    case "needs_review":
      return "minimal_hint";
    case "proficient":
    case "mastered":
      return "recall";
  }
}

export function computeStrokeBounds(strokes: Stroke[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let pointCount = 0;

  for (const stroke of strokes) {
    for (const pt of stroke) {
      pointCount++;
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }
  }

  return {
    pointCount,
    minX: pointCount ? minX : 0,
    minY: pointCount ? minY : 0,
    maxX: pointCount ? maxX : 0,
    maxY: pointCount ? maxY : 0,
    width: pointCount ? maxX - minX : 0,
    height: pointCount ? maxY - minY : 0,
  };
}

export function evaluateWritingAttempt(input: {
  strokes: Stroke[];
  width: number;
  height: number;
  expectedStrokeCounts: number[];
  selfAssessment: "correct" | "incorrect";
  shapeScore?: number | null;
}): WritingAnalysis {
  const drawnCount = input.strokes.length;
  const strokePassed =
    input.expectedStrokeCounts.length === 0 ||
    input.expectedStrokeCounts.includes(drawnCount);

  const bounds = computeStrokeBounds(input.strokes);
  const minSpan = Math.min(input.width, input.height) * 0.12;
  const reasonableSize =
    bounds.pointCount >= 2 &&
    (bounds.width >= minSpan || bounds.height >= minSpan);

  let shapeScore = input.shapeScore ?? null;
  if (shapeScore === null && reasonableSize) {
    // Fallback geometric coverage score when canvas glyph comparison is unavailable
    const fillRatio = Math.min(
      1,
      (Math.max(bounds.width, bounds.height) / Math.max(1, input.width)) * 1.4,
    );
    shapeScore = Math.round((strokePassed ? 0.75 : 0.45) * fillRatio * 100) / 100;
  }

  let quality: WritingQuality;
  if (input.selfAssessment === "incorrect" || drawnCount === 0) {
    quality = "incorrect";
  } else if (!strokePassed || (shapeScore !== null && shapeScore < 0.45)) {
    quality = "needs_improvement";
  } else if (shapeScore !== null && shapeScore >= 0.75) {
    quality = "excellent";
  } else {
    quality = "good";
  }

  return {
    checks: [
      {
        id: "stroke-count",
        passed: strokePassed,
        actual: drawnCount,
        expected: input.expectedStrokeCounts,
      },
    ],
    shapeScore,
    quality,
    selfAssessment: input.selfAssessment,
  };
}
