const MAGIC = [0x56, 0x47, 0x4d, 0x45];

export async function createSealKey(): Promise<{ raw: string; key: CryptoKey }> {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const rawBytes = new Uint8Array(await crypto.subtle.exportKey("raw", key));
  return { key, raw: bytesToBase64(rawBytes) };
}

function asBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export async function importSealKey(raw: string): Promise<CryptoKey> {
  const bytes = base64ToBytes(raw);
  return crypto.subtle.importKey("raw", asBuffer(bytes), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function sealBytes(key: CryptoKey, data: Uint8Array): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, asBuffer(data)));
  const out = new Uint8Array(4 + iv.length + cipher.length);
  out.set(MAGIC, 0);
  out.set(iv, 4);
  out.set(cipher, 16);
  return out;
}

export async function openBytes(key: CryptoKey, data: Uint8Array): Promise<Uint8Array | null> {
  if (data.length < 17 || MAGIC.some((byte, index) => data[index] !== byte)) return null;
  try {
    const iv = data.slice(4, 16);
    const cipher = data.slice(16);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: asBuffer(iv), tagLength: 128 }, key, asBuffer(cipher));
    return new Uint8Array(plain);
  } catch {
    return null;
  }
}

export function isSealed(data: Uint8Array): boolean {
  return data.length >= 4 && MAGIC.every((byte, index) => data[index] === byte);
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const size = 0x8000;
  for (let i = 0; i < bytes.length; i += size) binary += String.fromCharCode(...bytes.subarray(i, i + size));
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
