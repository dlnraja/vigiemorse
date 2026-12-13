/** Un cri est plus fort et plus tenu qu'un simple choc. Aucun audio n'est conservé ici. */
export function isScream(level: number, noiseFloor: number, sensitivity: number): boolean {
  if (!Number.isFinite(level) || !Number.isFinite(noiseFloor)) return false;
  const clamped = Math.min(1, Math.max(0, sensitivity));
  const floor = Math.max(noiseFloor, 0.003);
  const threshold = Math.max(0.22, floor * (5.5 + clamped * 3));
  return level >= threshold;
}

export function recommendSensitivity(noiseFloor: number): { sensitivity: number; place: "bureau" | "poche" | "sac" } {
  if (!Number.isFinite(noiseFloor) || noiseFloor < 0.03) return { sensitivity: 0.15, place: "bureau" };
  if (noiseFloor < 0.08) return { sensitivity: 0.45, place: "poche" };
  return { sensitivity: 0.85, place: "sac" };
}
