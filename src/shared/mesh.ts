export interface MeshPacket {
  code: string;
  lat: number;
  lng: number;
}

const MAGIC_A = 0x56;
const MAGIC_B = 0x47;

export function encodeMesh(packet: MeshPacket): Uint8Array {
  const bytes = new Uint8Array(14);
  bytes[0] = MAGIC_A;
  bytes[1] = MAGIC_B;
  const code = packet.code.replace(/^VGM-/, "").slice(0, 4).padEnd(4, "A");
  for (let i = 0; i < 4; i++) bytes[2 + i] = code.charCodeAt(i) & 0xff;
  const view = new DataView(bytes.buffer);
  view.setInt32(6, Math.round(packet.lat * 1e5), false);
  view.setInt32(10, Math.round(packet.lng * 1e5), false);
  return bytes;
}

export function decodeMesh(bytes: Uint8Array): MeshPacket | null {
  if (bytes.length < 14 || bytes[0] !== MAGIC_A || bytes[1] !== MAGIC_B) return null;
  let code = "";
  for (let i = 0; i < 4; i++) code += String.fromCharCode(bytes[2 + i]);
  if (!/^[A-Z2-9]{4}$/.test(code)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    code: `VGM-${code}`,
    lat: view.getInt32(6, false) / 1e5,
    lng: view.getInt32(10, false) / 1e5,
  };
}

export function relayDecision(seen: string[], packet: MeshPacket): { relay: boolean; seen: string[] } {
  const key = `${packet.code}:${packet.lat.toFixed(4)}:${packet.lng.toFixed(4)}`;
  if (seen.includes(key)) return { relay: false, seen };
  return { relay: true, seen: [...seen, key] };
}
