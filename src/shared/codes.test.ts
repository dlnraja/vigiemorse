import { describe, expect, it } from "vitest";
import { generateCode, isValidCode } from "./codes";
import { sms114Body, trustedSmsBody } from "./sms";

describe("codes et SMS", () => {
  it("fabrique un code VGM sans caractères ambigus", () => {
    const code = generateCode(() => 0);
    expect(code).toBe("VGM-AAAA");
    expect(isValidCode(code)).toBe(true);
    expect(isValidCode("VGM-0000")).toBe(false);
    expect(isValidCode("VGM-IIII")).toBe(false);
  });

  it("prépare le SMS aux proches et le modèle 114", () => {
    const trusted = trustedSmsBody({
      name: "Camille",
      url: "http://localhost:5173/watch/VGM-4K9P",
      lat: 48.8566,
      lng: 2.3522,
    });
    expect(trusted).toContain("VGM-4K9P");
    expect(trusted).toContain("48.85660");
    const sms = sms114Body({
      name: "Camille",
      url: "http://localhost:5173/watch/VGM-4K9P",
      lat: 48.85,
      lng: 2.35,
    });
    expect(sms.toLowerCase()).toContain("urgence");
    expect(sms).toContain("48.85000");
  });
});
