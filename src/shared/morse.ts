export interface RhythmTemplate {
  tapCount: number;
  /** Intervalles normalisés par leur somme : la vitesse globale n'entre pas en compte. */
  ratios: number[];
}

export type RhythmAdvice = "recommended" | "short" | "long";

export type LearnResult =
  | { ok: true; template: RhythmTemplate; advice: RhythmAdvice }
  | { ok: false; reason: "too_few_taps" | "too_many_taps" | "degenerate" | "pause_too_long" };

export type MatchReason =
  | "ok"
  | "too_few_taps"
  | "too_many_taps"
  | "degenerate"
  | "tolerance_exceeded";

export interface MatchResult {
  match: boolean;
  score: number;
  reason: MatchReason;
  burstTapCount: number;
  triggered: boolean;
}

export const MIN_TAPS = 4;
export const MAX_TAPS = 12;
export const RECOMMENDED_MIN = 7;
export const RECOMMENDED_MAX = 9;

/** 2-3-4 : deux coups, pause, trois coups, pause, quatre coups. */
export const DEMO_RHYTHM: RhythmTemplate = {
  tapCount: 9,
  ratios: [1, 3, 1, 1, 3, 1, 1, 1].map((part) => part / 12),
};

const BOUNCE_MS = 40;

export function intervalsOf(timestamps: number[]): number[] {
  const gaps: number[] = [];
  for (let i = 1; i < timestamps.length; i++) gaps.push(timestamps[i] - timestamps[i - 1]);
  return gaps;
}

export function templateContrast(template: RhythmTemplate): number {
  const min = Math.min(...template.ratios);
  const max = Math.max(...template.ratios);
  if (!(min > 0)) return Number.POSITIVE_INFINITY;
  return max / min;
}

export function isLowContrast(template: RhythmTemplate): boolean {
  return templateContrast(template) < 1.35;
}

function adviceFor(count: number): RhythmAdvice {
  if (count < RECOMMENDED_MIN) return "short";
  if (count > RECOMMENDED_MAX) return "long";
  return "recommended";
}

export function learnRhythm(timestamps: number[], idleCutoffMs = 1600): LearnResult {
  if (timestamps.length < MIN_TAPS) return { ok: false, reason: "too_few_taps" };
  if (timestamps.length > MAX_TAPS) return { ok: false, reason: "too_many_taps" };
  const gaps = intervalsOf(timestamps);
  if (gaps.some((gap) => !Number.isFinite(gap) || gap <= 0)) {
    return { ok: false, reason: "degenerate" };
  }
  if (gaps.some((gap) => gap > idleCutoffMs)) return { ok: false, reason: "pause_too_long" };
  const sum = gaps.reduce((total, gap) => total + gap, 0);
  return {
    ok: true,
    advice: adviceFor(timestamps.length),
    template: { tapCount: timestamps.length, ratios: gaps.map((gap) => gap / sum) },
  };
}

export function replayTimestamps(template: RhythmTemplate, start: number, totalMs: number): number[] {
  const stamps = [start];
  let cursor = start;
  for (const ratio of template.ratios) {
    cursor += ratio * totalMs;
    stamps.push(cursor);
  }
  return stamps;
}

function compareBurst(timestamps: number[], template: RhythmTemplate, tolerance: number): MatchResult {
  const learned = learnRhythm(timestamps, Number.POSITIVE_INFINITY);
  const burstTapCount = timestamps.length;
  if (!learned.ok) {
    return { match: false, score: 0, reason: "degenerate", burstTapCount, triggered: false };
  }
  const tol = isLowContrast(template) ? tolerance * 0.45 : tolerance;
  let errorSum = 0;
  let exceeded = false;
  for (let i = 0; i < template.ratios.length; i++) {
    const expected = Math.max(template.ratios[i], 1e-9);
    const rel = Math.abs(learned.template.ratios[i] - template.ratios[i]) / expected;
    errorSum += rel;
    if (rel > tol + 1e-9) exceeded = true;
  }
  const score = Math.max(0, 1 - errorSum / template.ratios.length);
  if (exceeded) {
    return { match: false, score, reason: "tolerance_exceeded", burstTapCount, triggered: false };
  }
  return { match: true, score, reason: "ok", burstTapCount, triggered: false };
}

export class RhythmGuard {
  private burst: number[] = [];
  private consecutive = 0;

  constructor(
    private template: RhythmTemplate,
    private options: { tolerance: number; idleCutoffMs: number },
  ) {}

  push(timestamp: number): MatchResult {
    if (this.burst.length > 0) {
      const gap = timestamp - this.burst[this.burst.length - 1];
      if (gap > this.options.idleCutoffMs) this.burst = [];
      else if (gap < BOUNCE_MS) {
        return {
          match: false,
          score: 0,
          reason: "degenerate",
          burstTapCount: this.burst.length,
          triggered: false,
        };
      }
    }
    this.burst.push(timestamp);
    if (this.burst.length < this.template.tapCount) {
      return {
        match: false,
        score: 0,
        reason: "too_few_taps",
        burstTapCount: this.burst.length,
        triggered: false,
      };
    }
    if (this.burst.length > this.template.tapCount) {
      this.burst = [];
      this.consecutive = 0;
      return {
        match: false,
        score: 0,
        reason: "too_many_taps",
        burstTapCount: this.template.tapCount + 1,
        triggered: false,
      };
    }
    const result = compareBurst(this.burst, this.template, this.options.tolerance);
    if (!result.match) return result;
    this.burst = [];
    this.consecutive += 1;
    const need = isLowContrast(this.template) ? 2 : 1;
    const triggered = this.consecutive >= need;
    if (triggered) this.consecutive = 0;
    return { ...result, triggered };
  }
}
