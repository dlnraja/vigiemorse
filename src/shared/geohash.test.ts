import { describe, expect, it } from "vitest";
import { coarseForPerimeter, encodeGeohash, geohashBounds } from "./geohash";

describe("position approximative", () => {
  it("réduit Paris à un centre de cellule, pas à la coordonnée exacte", () => {
    const exact = { lat: 48.85661, lng: 2.35222 };
    const coarse = coarseForPerimeter(exact.lat, exact.lng);
    expect(coarse.geohash).toHaveLength(5);
    expect(coarse.lat).not.toBe(exact.lat);
    expect(Math.abs(coarse.lat - exact.lat)).toBeLessThan(0.05);
    expect(Math.abs(coarse.lng - exact.lng)).toBeLessThan(0.05);
    expect(geohashBounds(coarse.geohash).lat).toBeCloseTo(coarse.lat, 5);
    expect(encodeGeohash(coarse.lat, coarse.lng)).toBe(coarse.geohash);
  });
});
