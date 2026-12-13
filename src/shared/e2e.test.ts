import { describe, expect, it } from "vitest";
import { createSealKey, importSealKey, isSealed, openBytes, sealBytes } from "./e2e";

describe("chiffrement AES-GCM", () => {
  it("ouvre un extrait avec la bonne clé et refuse une autre", async () => {
    const { raw, key } = await createSealKey();
    const sealed = await sealBytes(key, new TextEncoder().encode("preuve-audio"));
    expect(isSealed(sealed)).toBe(true);
    const opened = await openBytes(await importSealKey(raw), sealed);
    expect(new TextDecoder().decode(opened ?? new Uint8Array())).toBe("preuve-audio");

    const other = await createSealKey();
    expect(await openBytes(other.key, sealed)).toBeNull();
    const tampered = new Uint8Array(sealed);
    tampered[tampered.length - 1] ^= 0xff;
    expect(await openBytes(key, tampered)).toBeNull();
  });
});
