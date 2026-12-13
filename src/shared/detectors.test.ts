import { describe, expect, it } from "vitest";
import {
  calibrateNoise,
  isMotionStrike,
  isPercussivePeak,
  linearDelta,
  motionThreshold,
} from "./detectors";

describe("détection locale des frappes", () => {
  it("calibre le bruit ambiant sur la médiane", () => {
    expect(calibrateNoise([0.01, 0.02, 0.5, 0.03, 0.02])).toBeCloseTo(0.02);
  });

  it("entend un pic au bureau et l'ignore dans un sac si le seuil n'est pas atteint", () => {
    const floor = 0.02;
    expect(isPercussivePeak(0.04, floor, 0)).toBe(true);
    expect(isPercussivePeak(0.03, floor, 0)).toBe(false);
    expect(isPercussivePeak(0.04, floor, 1)).toBe(false);
    expect(isPercussivePeak(0.1, floor, 1)).toBe(true);
  });

  it("reconnaît un choc d'accéléromètre au-dessus du seuil poche ou sac", () => {
    expect(motionThreshold(0)).toBeLessThan(motionThreshold(1));
    expect(isMotionStrike(linearDelta({ x: 0, y: 0, z: 9 }, { x: 0, y: 0, z: 9.2 }), motionThreshold(0))).toBe(
      false,
    );
    expect(isMotionStrike(linearDelta({ x: 0, y: 0, z: 20 }, { x: 0, y: 0, z: 9 }), motionThreshold(1))).toBe(
      false,
    );
    expect(isMotionStrike(linearDelta({ x: 12, y: 1, z: 9 }, { x: 0, y: 0, z: 9 }), motionThreshold(0))).toBe(
      true,
    );
  });
});
