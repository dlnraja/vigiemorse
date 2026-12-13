import { sha256BytesHex, sha256Hex } from "./sha256";

export const GENESIS = "0".repeat(64);

export type EvidenceType = "gps" | "audio" | "meta";

export interface EvidenceEntry {
  index: number;
  type: EvidenceType;
  timestamp: string;
  contentHash: string;
  meta: string;
  prevHash: string;
  hash: string;
}

export function gpsContent(lat: number, lng: number, accuracy: number): string {
  return `gps:${lat.toFixed(6)},${lng.toFixed(6)},${Math.round(accuracy)}`;
}

export function chainMaterial(
  prevHash: string,
  timestamp: string,
  type: string,
  contentHash: string,
  meta: string,
): string {
  return `${prevHash}|${timestamp}|${type}|${contentHash}|${meta}`;
}

function contentHashOf(content: string | Uint8Array): string {
  return typeof content === "string" ? sha256Hex(content) : sha256BytesHex(content);
}

export function sealEntry(
  prev: EvidenceEntry | null,
  input: { type: EvidenceType; timestamp: string; content: string | Uint8Array; meta: string },
): EvidenceEntry {
  const contentHash = contentHashOf(input.content);
  const prevHash = prev?.hash ?? GENESIS;
  const hash = sha256Hex(chainMaterial(prevHash, input.timestamp, input.type, contentHash, input.meta));
  return {
    index: prev ? prev.index + 1 : 0,
    type: input.type,
    timestamp: input.timestamp,
    contentHash,
    meta: input.meta,
    prevHash,
    hash,
  };
}

export function verifyChain(entries: EvidenceEntry[]): { valid: boolean; brokenAt?: number } {
  let prevHash = GENESIS;
  for (const entry of entries) {
    if (entry.prevHash !== prevHash) return { valid: false, brokenAt: entry.index };
    const expected = sha256Hex(
      chainMaterial(entry.prevHash, entry.timestamp, entry.type, entry.contentHash, entry.meta),
    );
    if (expected !== entry.hash) return { valid: false, brokenAt: entry.index };
    prevHash = entry.hash;
  }
  return { valid: true };
}

export function verifyContent(entry: EvidenceEntry, content: string | Uint8Array): boolean {
  return contentHashOf(content) === entry.contentHash;
}
