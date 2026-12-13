const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateCode(randomByte: () => number): string {
  let raw = "";
  for (let i = 0; i < 4; i++) raw += ALPHABET[Math.abs(randomByte()) % ALPHABET.length];
  return `VGM-${raw}`;
}

export function isValidCode(code: string): boolean {
  return /^VGM-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/.test(code);
}

export function randomCode(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let index = 0;
  return generateCode(() => bytes[index++] ?? 0);
}
