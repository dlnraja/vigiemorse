import { describe, expect, it } from "vitest";
import { incidentCard } from "./incident";

describe("carte d'incident", () => {
  it("prépare un texte daté pour le 114", () => {
    const card = incidentCard({
      name: "Camille",
      phone: "0677889900",
      note: "Groupe O+",
      code: "VGM-4K9P",
      url: "https://example.test/watch/VGM-4K9P",
      startedAt: Date.parse("2026-12-13T18:00:00.000Z"),
      role: "victim",
      lat: 48.8566,
      lng: 2.3522,
      accuracy: 12,
    });
    expect(card.body).toContain("VGM-4K9P");
    expect(card.body).toContain("48.85660");
    expect(card.body).toContain("Groupe O+");
    expect(card.sms114.toLowerCase()).toContain("urgence");
    expect(card.sms114).toContain("48.85660");
  });
});
