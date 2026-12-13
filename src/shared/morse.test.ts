import { describe, expect, it } from "vitest";
import {
  DEMO_RHYTHM,
  RhythmGuard,
  isLowContrast,
  learnRhythm,
  replayTimestamps,
  templateContrast,
} from "./morse";

/** Rythme 2-3-4 : deux coups, pause, trois coups, pause, quatre coups. */
function pattern234(scale: number, start = 0): number[] {
  const short = 200 * scale;
  const long = 600 * scale;
  const gaps = [short, long, short, short, long, short, short, short];
  const stamps = [start];
  for (const gap of gaps) stamps.push(stamps[stamps.length - 1] + gap);
  return stamps;
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("apprentissage du rythme", () => {
  it("retient 9 frappes 2-3-4 et signale la plage recommandée", () => {
    const learned = learnRhythm(pattern234(1));
    expect(learned.ok).toBe(true);
    if (!learned.ok) return;
    expect(learned.template.tapCount).toBe(9);
    expect(learned.template.ratios).toHaveLength(8);
    expect(learned.advice).toBe("recommended");
    expect(learned.template.ratios.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 8);
  });

  it("accepte un rythme plus court ou plus long, hors recommandation", () => {
    const four = learnRhythm([0, 120, 300, 420]);
    expect(four.ok).toBe(true);
    if (four.ok) expect(four.advice).toBe("short");
    const twelve = learnRhythm(Array.from({ length: 12 }, (_, i) => i * 180));
    expect(twelve.ok).toBe(true);
    if (twelve.ok) expect(twelve.advice).toBe("long");
  });

  it("refuse trop peu de frappes, un tempo dégénéré ou une pause interne trop longue", () => {
    expect(learnRhythm([0, 100, 200]).ok).toBe(false);
    expect(learnRhythm([0, 0, 0, 0, 0]).ok).toBe(false);
    const slow = [0, 200, 4000, 4200, 4400];
    const rejected = learnRhythm(slow, 1600);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.reason).toBe("pause_too_long");
  });
});

describe("reconnaissance indépendante de la vitesse", () => {
  const tolerance = 0.28;

  it("reconnaît le même rythme joué deux fois plus vite", () => {
    const learned = learnRhythm(pattern234(1));
    expect(learned.ok).toBe(true);
    if (!learned.ok) return;
    const guard = new RhythmGuard(learned.template, { tolerance, idleCutoffMs: 4000 });
    let triggered = false;
    for (const ts of pattern234(0.5, 10_000)) {
      triggered = guard.push(ts).triggered || triggered;
    }
    expect(triggered).toBe(true);
  });

  it("tolère une petite déformation et rejette un intervalle hors tolérance", () => {
    const learned = learnRhythm(pattern234(1));
    expect(learned.ok).toBe(true);
    if (!learned.ok) return;
    const base = pattern234(1, 0);
    const deform = (factor: number) => {
      const gaps = base.slice(1).map((t, i) => (t - base[i]) * (i === 1 ? factor : 1));
      return gaps.reduce<number[]>((stamps, gap) => [...stamps, stamps[stamps.length - 1] + gap], [base[0]]);
    };
    const guard = new RhythmGuard(learned.template, { tolerance, idleCutoffMs: 4000 });
    expect(deform(1.12).reduce((hit, ts) => guard.push(ts).triggered || hit, false)).toBe(true);

    const wrong = deform(2.4);
    const guard2 = new RhythmGuard(learned.template, { tolerance, idleCutoffMs: 4000 });
    const result = wrong.map((ts) => guard2.push(ts)).at(-1);
    expect(result?.triggered).toBe(false);
    expect(result?.reason).toBe("tolerance_exceeded");
  });

  it("ne se déclenche pas sur un nombre de frappes incorrect", () => {
    const guard = new RhythmGuard(DEMO_RHYTHM, { tolerance, idleCutoffMs: 4000 });
    const partial = pattern234(1).slice(0, 7);
    const last = partial.map((ts) => guard.push(ts)).at(-1);
    expect(last?.reason).toBe("too_few_taps");
    expect(last?.triggered).toBe(false);

    const extra = new RhythmGuard(DEMO_RHYTHM, { tolerance, idleCutoffMs: 4000 });
    const taps = Array.from({ length: 10 }, (_, i) => i * 180);
    const reasons = taps.map((ts) => extra.push(ts));
    expect(reasons.some((r) => r.reason === "too_many_taps")).toBe(true);
    expect(reasons.some((r) => r.triggered)).toBe(false);
  });

  it("ignore le bruit irrégulier et un métronome qui n'est pas le modèle", () => {
    const guard = new RhythmGuard(DEMO_RHYTHM, { tolerance: 0.2, idleCutoffMs: 5000 });
    const rand = mulberry32(42);
    let t = 0;
    const hits = [];
    for (let i = 0; i < 9; i++) {
      t += 80 + rand() * 700;
      hits.push(guard.push(t));
    }
    expect(hits.some((h) => h.triggered)).toBe(false);

    const metro = new RhythmGuard(DEMO_RHYTHM, { tolerance: 0.3, idleCutoffMs: 5000 });
    const even = Array.from({ length: 9 }, (_, i) => i * 250);
    expect(even.map((ts) => metro.push(ts)).some((h) => h.triggered)).toBe(false);
  });

  it("exige deux réussites consécutives pour un rythme sans contraste", () => {
    const flat = learnRhythm([0, 200, 400, 600, 800, 1000, 1200]);
    expect(flat.ok).toBe(true);
    if (!flat.ok) return;
    expect(isLowContrast(flat.template)).toBe(true);
    expect(templateContrast(flat.template)).toBeLessThan(1.35);

    const guard = new RhythmGuard(flat.template, { tolerance: 0.3, idleCutoffMs: 2000 });
    const once = replayTimestamps(flat.template, 0, 1200);
    const first = once.map((ts) => guard.push(ts));
    expect(first.at(-1)?.match).toBe(true);
    expect(first.at(-1)?.triggered).toBe(false);

    const twice = replayTimestamps(flat.template, 4000, 1200);
    const second = twice.map((ts) => guard.push(ts));
    expect(second.at(-1)?.triggered).toBe(true);
  });

  it("sépare deux essais par un silence et ne mélange pas les frappes", () => {
    const guard = new RhythmGuard(DEMO_RHYTHM, { tolerance: 0.25, idleCutoffMs: 1500 });
    for (const ts of pattern234(1).slice(0, 4)) guard.push(ts);
    const later = pattern234(1, 20_000);
    const results = later.map((ts) => guard.push(ts));
    expect(results.at(-1)?.triggered).toBe(true);
  });

  it("rejoue le rythme de démonstration à l'identique", () => {
    const guard = new RhythmGuard(DEMO_RHYTHM, { tolerance: 0.05, idleCutoffMs: 5000 });
    const stamps = replayTimestamps(DEMO_RHYTHM, 1000, 2400);
    expect(stamps).toHaveLength(DEMO_RHYTHM.tapCount);
    expect(stamps.map((ts) => guard.push(ts)).at(-1)?.triggered).toBe(true);
  });
});
