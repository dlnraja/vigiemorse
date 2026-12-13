import { describe, expect, it } from "vitest";
import { isScream, recommendSensitivity } from "./scream";

describe("cris et calibration", () => {
  it("distingue un cri d'un bruit de fond", () => {
    expect(isScream(0.05, 0.02, 0.3)).toBe(false);
    expect(isScream(0.4, 0.02, 0.3)).toBe(true);
  });

  it("recommande bureau, poche ou sac selon le bruit", () => {
    expect(recommendSensitivity(0.01).place).toBe("bureau");
    expect(recommendSensitivity(0.05).place).toBe("poche");
    expect(recommendSensitivity(0.12).place).toBe("sac");
    expect(recommendSensitivity(0.12).sensitivity).toBeGreaterThan(recommendSensitivity(0.01).sensitivity);
  });
});
