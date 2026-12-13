import { describe, expect, it } from "vitest";
import { BEACON_WARNING, findMyMaterial, generateFindMyBeacon, injectBeaconFixes, phoneEmissionCapability, serialKeyFrame } from "./beacon";

describe("balise Find My expérimentale", () => {
  it("reste impossible depuis un Android non rooté", () => {
    expect(phoneEmissionCapability().possible).toBe(false);
    expect(phoneEmissionCapability().reason).toMatch(/MAC BLE/);
    expect(BEACON_WARNING.join(" ")).toMatch(/compte secondaire/);
  });

  it("encode l'adresse MAC et l'annonce à partir de la clé publique", () => {
    const beacon = generateFindMyBeacon();
    expect(beacon.publicKey).toHaveLength(28);
    expect(beacon.advertisement).toHaveLength(31);
    expect(beacon.advertisement[2]).toBe(0x4c);
    expect(beacon.advertisement[3]).toBe(0x00);
    expect(beacon.mac[0]! & 0xc0).toBe(0xc0);
    const again = findMyMaterial(beacon.publicKey);
    expect(again.advertisement[7]).toBe(beacon.publicKey[6]);
    expect(serialKeyFrame(beacon.publicKey).slice(0, 9)).toEqual(new TextEncoder().encode("VIGIEKEY\x1c"));
  });

  it("injecte la position de balise dans le dossier, pas une émission", () => {
    const note = injectBeaconFixes("Alerte", [
      { source: "find-my", lat: 48.85, lng: 2.35, timestamp: "2026-12-13T18:00:00.000Z" },
    ], "https://example.test/tag");
    expect(note).toContain("find-my");
    expect(note).toContain("https://example.test/tag");
    expect(note).not.toMatch(/émis sur le réseau/);
  });
});
