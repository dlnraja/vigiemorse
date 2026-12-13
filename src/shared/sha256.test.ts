import { describe, expect, it } from "vitest";
import { sha256Hex } from "./sha256";

describe("SHA-256", () => {
  it("hache la chaîne vide selon le vecteur FIPS", () => {
    expect(sha256Hex("")).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
  });

  it("hache « abc » selon le vecteur FIPS", () => {
    expect(sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("hache un message plus long qu'un bloc", () => {
    expect(sha256Hex("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")).toBe(
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
    );
  });

  it("produit 64 caractères hexadécimaux", () => {
    expect(sha256Hex("VigieMorse")).toMatch(/^[0-9a-f]{64}$/);
  });
});
