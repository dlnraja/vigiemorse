import { describe, expect, it } from "vitest";
import { USAGE_PRESETS, presetById } from "./presets";

describe("profils d'usage", () => {
  it("couvre le quotidien, la nuit, l'isolement, l'adolescence et le témoin", () => {
    expect(USAGE_PRESETS.map((preset) => preset.id)).toEqual(["quotidien", "nuit", "isole", "ado", "temoin"]);
    expect(presetById("nuit").sensitivity).toBeLessThan(presetById("isole").sensitivity);
    expect(presetById("ado").persist48h).toBe(true);
  });
});
