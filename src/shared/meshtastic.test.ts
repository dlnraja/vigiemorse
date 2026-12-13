import { describe, expect, it } from "vitest";
import { decodeTextPayload, encodeToRadio, meshtasticAlertText } from "./meshtastic";

describe("Meshtastic", () => {
  it("encode un texte LoRa que l'on relit dans le protobuf", () => {
    const text = meshtasticAlertText({ code: "VGM-4K9P", name: "Camille", lat: 48.8566, lng: 2.3522 });
    const frame = encodeToRadio(text, 42, 3);
    expect(frame[0]).toBe((1 << 3) | 2);
    expect(decodeTextPayload(frame)).toBe(text);
    expect(text).toContain("48.85660");
  });
});
