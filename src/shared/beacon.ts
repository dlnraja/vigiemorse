import { p224 } from "./p224";
import { bytesToBase64 } from "./e2e";

export const BEACON_WARNING = [
  "Module expérimental, actif par défaut. Vous pouvez le couper dans les réglages.",
  "Émettre une balise sur le réseau Find My d'Apple ou Find Hub de Google est contraire à leurs conditions d'utilisation.",
  "Le compte Apple ou Google utilisé pour récupérer les rapports peut être bloqué. Un compte secondaire est recommandé, jamais le compte principal.",
  "VigieMorse ne contacte pas Apple ni Google. Les positions reviennent par un pont que vous hébergez.",
  "Si un root est détecté, l'application tente l'émission depuis le téléphone. Sinon, une balise ESP32 ou nRF reste optionnelle : l'adresse MAC BLE doit porter le début de la clé publique, et Android ne permet pas de la fixer sans root.",
];

export interface FindMyBeacon {
  privateKey: Uint8Array;
  publicKey: Uint8Array;
  mac: Uint8Array;
  advertisement: Uint8Array;
}

export function phoneEmissionCapability(): { possible: false; reason: string } {
  return {
    possible: false,
    reason:
      "Sans root, Android n'offre pas d'API publique pour choisir l'adresse MAC BLE, alors que l'émission Find My exige que cette adresse soit le préfixe de la clé publique. Le mode root s'active seulement si su répond uid=0, et l'émission reste sans effet si la pile Bluetooth la refuse. Une balise ESP32 ou nRF flashée est alors l'option.",
  };
}

export function generateFindMyBeacon(): FindMyBeacon {
  const privateKey = p224.utils.randomPrivateKey();
  const uncompressed = p224.getPublicKey(privateKey, false);
  if (uncompressed.length !== 57 || uncompressed[0] !== 0x04) {
    throw new Error("Clé publique P-224 inattendue");
  }
  const publicKey = uncompressed.slice(1, 29);
  return { privateKey, publicKey, ...findMyMaterial(publicKey) };
}

export function findMyMaterial(publicKey: Uint8Array): { mac: Uint8Array; advertisement: Uint8Array } {
  if (publicKey.length !== 28) throw new Error("La clé publique Find My fait 28 octets");
  const mac = publicKey.slice(0, 6);
  mac[0] |= 0xc0;
  const advertisement = new Uint8Array(31);
  advertisement.set([0x1e, 0xff, 0x4c, 0x00, 0x12, 0x19, 0x00], 0);
  advertisement.set(publicKey.slice(6), 7);
  return { mac, advertisement };
}

export function beaconHeader(mac: Uint8Array, advertisement: Uint8Array): string {
  const list = (bytes: Uint8Array) => [...bytes].map((byte) => `0x${byte.toString(16).padStart(2, "0")}`).join(", ");
  return `static const uint8_t vigie_mac[6] = { ${list(mac)} };\nstatic const uint8_t vigie_adv[31] = { ${list(advertisement)} };\n`;
}

export function serialKeyFrame(publicKey: Uint8Array): Uint8Array {
  const header = new TextEncoder().encode("VIGIEKEY");
  const frame = new Uint8Array(header.length + 1 + publicKey.length);
  frame.set(header, 0);
  frame[header.length] = publicKey.length;
  frame.set(publicKey, header.length + 1);
  return frame;
}

export function esptoolCommand(port = "/dev/ttyUSB0"): string {
  return `esptool.py --chip esp32 --port ${port} --baud 460800 write_flash 0x10000 firmware/esp32-findmy/build/vigie-beacon.bin`;
}

export interface BeaconFix {
  lat: number;
  lng: number;
  accuracy?: number;
  timestamp: string;
  source: "find-my" | "find-hub";
}

export function injectBeaconFixes(note: string, fixes: BeaconFix[], tagUrl?: string): string {
  const lines = fixes.map(
    (fix) => `${fix.source} ${fix.timestamp} ${fix.lat.toFixed(5)},${fix.lng.toFixed(5)}`,
  );
  const tag = tagUrl ? `\nLien de suivi tag : ${tagUrl}` : "";
  return `${note}\nPositions balise :\n${lines.join("\n")}${tag}`.trim();
}

export function privateKeyExportName(): string {
  return "vigie-findmy-prive.hex";
}

export function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function publicKeyBase64(publicKey: Uint8Array): string {
  return bytesToBase64(publicKey);
}
