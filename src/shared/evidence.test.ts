import { describe, expect, it } from "vitest";
import { GENESIS, gpsContent, sealEntry, verifyChain, verifyContent } from "./evidence";
import { sha256Hex } from "./sha256";

describe("coffre de preuves chaîné", () => {
  it("relie chaque entrée au hash précédent et reste vérifiable", () => {
    const gps = sealEntry(null, {
      type: "gps",
      timestamp: "2026-12-13T18:00:00.000Z",
      content: gpsContent(48.8566, 2.3522, 12),
      meta: "gps",
    });
    expect(gps.index).toBe(0);
    expect(gps.prevHash).toBe(GENESIS);
    expect(gps.hash).toHaveLength(64);
    expect(gps.hash).not.toBe(sha256Hex("autre"));

    const audio = sealEntry(gps, {
      type: "audio",
      timestamp: "2026-12-13T18:00:01.000Z",
      content: new Uint8Array([1, 2, 3, 4, 5]),
      meta: "audio:5",
    });
    expect(audio.prevHash).toBe(gps.hash);
    expect(audio.index).toBe(1);

    expect(verifyChain([gps, audio])).toEqual({ valid: true });
    expect(verifyContent(audio, new Uint8Array([1, 2, 3, 4, 5]))).toBe(true);
    expect(verifyContent(audio, new Uint8Array([1, 2, 3, 4, 6]))).toBe(false);
  });

  it("détecte une altération du contenu, de l'ordre ou d'un maillon", () => {
    const first = sealEntry(null, {
      type: "meta",
      timestamp: "2026-12-13T18:00:00.000Z",
      content: "alerte",
      meta: "start",
    });
    const second = sealEntry(first, {
      type: "gps",
      timestamp: "2026-12-13T18:00:02.000Z",
      content: gpsContent(43.61, 3.877, 8),
      meta: "gps",
    });
    const tampered = { ...second, meta: "gps-modifie" };
    expect(verifyChain([first, tampered]).valid).toBe(false);
    expect(verifyChain([first, tampered]).brokenAt).toBe(second.index);

    const swapped = { ...second, prevHash: GENESIS };
    expect(verifyChain([first, swapped]).valid).toBe(false);

    const reordered = verifyChain([second, first]);
    expect(reordered.valid).toBe(false);
  });
});
