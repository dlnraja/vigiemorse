import { describe, expect, it } from "vitest";
import { buildZip } from "./zip";

describe("archive ZIP du dossier de preuves", () => {
  it("écrit un zip stocké lisible, sans compression propriétaire", () => {
    const manifest = new TextEncoder().encode('{"algorithm":"SHA-256","ok":true}');
    const zip = buildZip([{ name: "manifest.json", data: manifest }]);
    expect(zip[0]).toBe(0x50);
    expect(zip[1]).toBe(0x4b);
    expect(zip[2]).toBe(0x03);
    expect(zip[3]).toBe(0x04);
    expect(new TextDecoder().decode(zip)).toContain("manifest.json");
  });
});
