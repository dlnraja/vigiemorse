import { describe, expect, it } from "vitest";
import { decodeMesh, encodeMesh, relayDecision, relayHop } from "./mesh";

describe("relais mesh", () => {
  it("encode et relit un paquet court", () => {
    const encoded = encodeMesh({ code: "VGM-4K9P", lat: 48.8566, lng: 2.3522 });
    expect(encoded).toHaveLength(16);
    expect(decodeMesh(encoded)?.ttl).toBe(4);
    const decoded = decodeMesh(encoded);
    expect(decoded?.code).toBe("VGM-4K9P");
    expect(decoded?.lat).toBeCloseTo(48.8566, 4);
    expect(decoded?.lng).toBeCloseTo(2.3522, 4);
  });

  it("rejette un paquet tronqué et ne relaie pas deux fois", () => {
    expect(decodeMesh(new Uint8Array([1, 2, 3]))).toBeNull();
    const packet = { code: "VGM-ABCD", lat: 43.61, lng: 3.88, ttl: 2 };
    const first = relayDecision([], packet);
    expect(first.relay).toBe(true);
    expect(relayDecision(first.seen, packet).relay).toBe(false);
    const lastHop = relayHop([], { ...packet, ttl: 1 });
    expect(lastHop.relay).toBe(false);
    expect(lastHop.outgoing).toBeNull();
  });
});
