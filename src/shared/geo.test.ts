import { describe, expect, it } from "vitest";
import { haversineKm, isDispatchableHelper, nearest } from "./geo";

describe("Haversine", () => {
  it("vaut zéro pour deux points identiques", () => {
    expect(haversineKm({ lat: 48.8566, lng: 2.3522 }, { lat: 48.8566, lng: 2.3522 })).toBe(0);
  });

  it("mesure environ 111,2 km pour un degré de latitude", () => {
    const km = haversineKm({ lat: 48, lng: 2 }, { lat: 49, lng: 2 });
    expect(km).toBeGreaterThan(110.5);
    expect(km).toBeLessThan(111.7);
  });
});

describe("les N plus proches, sans plafond de distance", () => {
  const origin = { lat: 48.8566, lng: 2.3522 };

  const helpers = [
    { id: "pres", lat: 48.86, lng: 2.35, status: "verified" as const },
    { id: "loin", lat: 43.61, lng: 3.88, status: "verified" as const },
    { id: "attente", lat: 48.857, lng: 2.353, status: "pending" as const },
    { id: "banni", lat: 48.858, lng: 2.351, status: "banned" as const },
    { id: "signale", lat: 48.859, lng: 2.354, status: "reported" as const },
    { id: "moyen", lat: 48.9, lng: 2.4, status: "verified" as const },
  ];

  it("trie les aidants vérifiés et conserve un aidant très éloigné", () => {
    const pool = helpers.filter(isDispatchableHelper);
    expect(pool.map((h) => h.id)).toEqual(["pres", "loin", "moyen"]);
    const { ranked, radiusKm } = nearest(origin, pool, 50);
    expect(ranked.map((r) => r.item.id)).toEqual(["pres", "moyen", "loin"]);
    expect(ranked[0].distanceKm).toBeLessThan(ranked[1].distanceKm);
    expect(ranked[2].distanceKm).toBeGreaterThan(400);
    expect(radiusKm).toBeCloseTo(ranked[2].distanceKm, 6);
  });

  it("limite à N résultats et départage les égalités par identifiant", () => {
    const ties = [
      { id: "b", lat: 49, lng: 2 },
      { id: "a", lat: 49, lng: 2 },
    ];
    const { ranked, radiusKm } = nearest({ lat: 48, lng: 2 }, ties, 1);
    expect(ranked).toHaveLength(1);
    expect(ranked[0].item.id).toBe("a");
    expect(radiusKm).toBeGreaterThan(100);
  });

  it("retourne un rayon nul s'il n'y a personne", () => {
    expect(nearest(origin, [], 50)).toEqual({ ranked: [], radiusKm: 0 });
  });
});
