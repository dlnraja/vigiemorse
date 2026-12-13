export interface Journey {
  startedAt: number;
  durationMs: number;
  confirmed: boolean;
  duress: boolean;
}

export type JourneyOutcome = "running" | "confirmed" | "due" | "duress-due";

export function journeyOutcome(journey: Journey, now: number): JourneyOutcome {
  if (journey.confirmed && !journey.duress) return "confirmed";
  if (now >= journey.startedAt + journey.durationMs) return journey.duress ? "duress-due" : "due";
  return "running";
}
