import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { verifyChain } from "../../src/shared/evidence";
import { Store } from "./store";

function fresh() {
  const dir = mkdtempSync(path.join(tmpdir(), "vigie-"));
  return new Store(path.join(dir, "db.json"), path.join(dir, "audio"));
}

describe("magasin des alertes", () => {
  it("prévient Marie, scelle le GPS et poursuit le suivi sous contrainte", () => {
    const store = fresh();
    store.bootstrap("dev-1");
    const alert = store.createAlert({
      deviceId: "dev-1",
      code: "VGM-4K9P",
      now: 1_000,
      trigger: "morse",
      role: "victim",
      origin: "http://localhost:5173",
      lat: 48.8566,
      lng: 2.3522,
      accuracy: 12,
    });
    expect(alert.smsLog[0]?.toName).toBe("Marie Dupont");
    expect(alert.smsLog[0]?.body).toContain("VGM-4K9P");
    expect(verifyChain(alert.evidence).valid).toBe(true);

    const decoy = store.applyPin("VGM-4K9P", "dev-1", "0000", 2_000);
    expect(decoy.screen).toBe("decoy");
    expect(decoy.alert.liveTracking).toBe(true);
    expect(decoy.alert.apparentStatus).toBe("cancelled");

    const moved = store.addPosition(
      "VGM-4K9P",
      { lat: 48.857, lng: 2.353, accuracy: 10, timestamp: "2026-12-13T18:00:02.000Z" },
      2_500,
    );
    expect(moved.accepted).toBe(true);
    expect(verifyChain(store.getAlert("VGM-4K9P")?.evidence ?? []).valid).toBe(true);

    const closed = store.applyPin("VGM-4K9P", "dev-1", "1234", 3_000);
    expect(closed.screen).toBe("closed");
    expect(closed.alert.liveTracking).toBe(false);
    const refused = store.addPosition(
      "VGM-4K9P",
      { lat: 48.86, lng: 2.36, accuracy: 8, timestamp: "2026-12-13T18:00:04.000Z" },
      3_100,
    );
    expect(refused.accepted).toBe(false);
  });

  it("cible les aidants vérifiés, y compris les plus éloignés", () => {
    const store = fresh();
    store.bootstrap("dev-1");
    store.createAlert({
      deviceId: "dev-1",
      code: "VGM-PAR2",
      now: 5_000,
      trigger: "community",
      role: "victim",
      origin: "http://localhost:5173",
      lat: 48.8566,
      lng: 2.3522,
      accuracy: 20,
    });
    const alert = store.escalate("VGM-PAR2", 6_000);
    expect(alert.community).toBe(true);
    expect(alert.targeted.length).toBeGreaterThan(8);
    expect(alert.targeted.some((item) => item.name === "Profil suspendu")).toBe(false);
    expect(alert.targeted.some((item) => item.name === "Maya Cohen")).toBe(false);
    expect(alert.radiusKm).toBeGreaterThan(400);
    expect(alert.chats[0]?.text).toMatch(/seul/);
  });
});
