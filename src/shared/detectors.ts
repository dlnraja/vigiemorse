export function calibrateNoise(samples: number[]): number {
  if (samples.length === 0) return 0.01;
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/** 0 = bureau (sensible), 1 = sac (seuil haut). */
export function isPercussivePeak(level: number, noiseFloor: number, sensitivity: number): boolean {
  if (!Number.isFinite(level) || !Number.isFinite(noiseFloor)) return false;
  const clamped = Math.min(1, Math.max(0, sensitivity));
  const floor = Math.max(noiseFloor, 0.003);
  const multiplier = 1.8 + clamped * 2.7;
  return level >= floor * multiplier;
}

export function motionThreshold(sensitivity: number): number {
  const clamped = Math.min(1, Math.max(0, sensitivity));
  return 4 + clamped * 12;
}

export function linearDelta(
  current: { x: number; y: number; z: number },
  baseline: { x: number; y: number; z: number },
): number {
  return Math.hypot(current.x - baseline.x, current.y - baseline.y, current.z - baseline.z);
}

export function isMotionStrike(accelerationMs2: number, threshold: number): boolean {
  return Number.isFinite(accelerationMs2) && accelerationMs2 >= threshold;
}
