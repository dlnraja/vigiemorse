import { createCurve } from "@noble/curves/_shortw_utils.js";
import { Field } from "@noble/curves/abstract/modular.js";
import { sha256 } from "@noble/hashes/sha2.js";

const Fp = Field(0xffffffffffffffffffffffffffffffff000000000000000000000001n);

/** NIST P-224 / secp224r1. OpenHaystack publie la coordonnée X, 28 octets. */
export const p224 = createCurve(
  {
    a: Fp.create(-3n),
    b: 0xb4050a850c04b3abf54132565044b0b7d7bfd8ba270b39432355ffb4n,
    Fp,
    n: 0xffffffffffffffffffffffffffff16a2e0b8f03e13dd29455c5c2a3dn,
    Gx: 0xb70e0cbd6bb4bf7f321390b94a03c1d356c21122343280d6115c1d21n,
    Gy: 0xbd376388b5f723fb4c22dfe6cd4375a05a07476444d5819985007e34n,
    h: 1n,
    lowS: false,
  },
  sha256,
);
