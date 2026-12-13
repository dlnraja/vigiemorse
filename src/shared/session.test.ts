import { describe, expect, it } from "vitest";
import { RETENTION_MS, applyPin, isConsultable, isLocatable, openAlert } from "./session";
import { journeyOutcome } from "./journey";

const secrets = { normal: "1234", duress: "0000" };

describe("PIN normal, PIN de contrainte et rétention 48 h", () => {
  it("le PIN normal clôt le suivi et conserve l'historique 48 h si l'option est active", () => {
    const opened = openAlert(1_000, true);
    const now = 5_000;
    const effect = applyPin(opened, "1234", secrets, now);
    expect(effect.screen).toBe("closed");
    expect(effect.life.liveTracking).toBe(false);
    expect(effect.life.duress).toBe(false);
    expect(effect.life.apparentStatus).toBe("closed");
    expect(isLocatable(effect.life, now + 1000)).toBe(false);
    expect(isConsultable(effect.life, now + RETENTION_MS - 1)).toBe(true);
    expect(isConsultable(effect.life, now + RETENTION_MS + 1)).toBe(false);
  });

  it("sans rétention, le PIN normal retire aussi la consultation", () => {
    const effect = applyPin(openAlert(0, false), "1234", secrets, 10);
    expect(isConsultable(effect.life, 11)).toBe(false);
  });

  it("le PIN de contrainte affiche une annulation et poursuit le suivi 48 h", () => {
    const now = 9_000;
    const effect = applyPin(openAlert(1_000, true), "0000", secrets, now);
    expect(effect.screen).toBe("decoy");
    expect(effect.life.apparentStatus).toBe("cancelled");
    expect(effect.life.duress).toBe(true);
    expect(effect.life.liveTracking).toBe(true);
    expect(isLocatable(effect.life, now + 60_000)).toBe(true);
    expect(isConsultable(effect.life, now + 60_000)).toBe(true);
    expect(isLocatable(effect.life, now + RETENTION_MS + 1)).toBe(false);
    expect(isConsultable(effect.life, now + RETENTION_MS + 1)).toBe(false);
  });

  it("un mauvais PIN ne change rien, et un PIN identique aux deux rôles clôt vraiment", () => {
    const opened = openAlert(0, true);
    const rejected = applyPin(opened, "9999", secrets, 50);
    expect(rejected.screen).toBe("rejected");
    expect(rejected.life).toEqual(opened);

    const ambiguous = applyPin(opened, "1234", { normal: "1234", duress: "1234" }, 80);
    expect(ambiguous.screen).toBe("closed");
    expect(ambiguous.life.liveTracking).toBe(false);
  });

  it("le PIN normal après une contrainte arrête réellement le suivi", () => {
    const decoy = applyPin(openAlert(0, true), "0000", secrets, 100);
    const closed = applyPin(decoy.life, "1234", secrets, 200);
    expect(closed.screen).toBe("closed");
    expect(isLocatable(closed.life, 250)).toBe(false);
    expect(isConsultable(closed.life, 250)).toBe(true);
  });
});

describe("minuteur de trajet", () => {
  it("reste en cours puis se déclenche à l'échéance", () => {
    const journey = { startedAt: 0, durationMs: 600_000, confirmed: false, duress: false };
    expect(journeyOutcome(journey, 599_000)).toBe("running");
    expect(journeyOutcome(journey, 600_000)).toBe("due");
  });

  it("la confirmation annule l'échéance, la contrainte la maintient en silence", () => {
    expect(
      journeyOutcome({ startedAt: 0, durationMs: 1000, confirmed: true, duress: false }, 5000),
    ).toBe("confirmed");
    expect(
      journeyOutcome({ startedAt: 0, durationMs: 1000, confirmed: true, duress: true }, 5000),
    ).toBe("duress-due");
  });
});
