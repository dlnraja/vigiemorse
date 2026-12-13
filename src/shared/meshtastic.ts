const TEXT_MESSAGE_APP = 1;
const BROADCAST = 0xffffffff;

function varint(value: number): number[] {
  const out: number[] = [];
  let rest = value >>> 0;
  while (rest > 0x7f) {
    out.push((rest & 0x7f) | 0x80);
    rest >>>= 7;
  }
  out.push(rest);
  return out;
}

function key(field: number, wire: number): number[] {
  return varint((field << 3) | wire);
}

function fieldVarint(field: number, value: number): number[] {
  return [...key(field, 0), ...varint(value)];
}

function fieldFixed32(field: number, value: number): number[] {
  const bytes = [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff];
  return [...key(field, 5), ...bytes];
}

function fieldBytes(field: number, data: Uint8Array): number[] {
  return [...key(field, 2), ...varint(data.length), ...data];
}

export const MESHTASTIC_SERVICE = "6ba1b218-15a8-461f-9fa8-5dcae273eafd";
export const MESHTASTIC_TO_RADIO = "f75c76d2-129e-4fcb-b7a9-7c1c5e8c0c0e";
export const MESHTASTIC_FROM_RADIO = "2c55e69e-4993-11ed-b878-0242ac120002";

export function encodeTextData(text: string): Uint8Array {
  const payload = new TextEncoder().encode(text);
  return new Uint8Array([...fieldVarint(1, TEXT_MESSAGE_APP), ...fieldBytes(2, payload)]);
}

export function encodeMeshPacket(text: string, id: number, hopLimit = 3): Uint8Array {
  const data = encodeTextData(text);
  const bytes = [
    ...fieldFixed32(2, BROADCAST),
    ...fieldBytes(4, data),
    ...fieldVarint(6, id >>> 0),
    ...fieldVarint(9, hopLimit),
  ];
  return new Uint8Array(bytes);
}

/** Enveloppe ToRadio attendue par le caractère BLE ToRadio. */
export function encodeToRadio(text: string, id: number, hopLimit = 3): Uint8Array {
  return new Uint8Array(fieldBytes(1, encodeMeshPacket(text, id, hopLimit)));
}

export function decodeTextPayload(packet: Uint8Array): string | null {
  let offset = 0;
  while (offset < packet.length) {
    let keyByte = 0;
    let shift = 0;
    let byte = 0;
    do {
      byte = packet[offset++] ?? 0;
      keyByte |= (byte & 0x7f) << shift;
      shift += 7;
    } while (byte & 0x80);
    const field = keyByte >> 3;
    const wire = keyByte & 7;
    if (wire === 2) {
      let length = 0;
      shift = 0;
      do {
        byte = packet[offset++] ?? 0;
        length |= (byte & 0x7f) << shift;
        shift += 7;
      } while (byte & 0x80);
      const slice = packet.slice(offset, offset + length);
      offset += length;
      if (field === 2) return new TextDecoder().decode(slice);
      const nested = decodeTextPayload(slice);
      if (nested) return nested;
    } else if (wire === 0) {
      do {
        byte = packet[offset++] ?? 0;
      } while (byte & 0x80);
    } else if (wire === 5) {
      offset += 4;
    } else {
      return null;
    }
  }
  return null;
}

export function meshtasticAlertText(input: { code: string; lat: number; lng: number; name: string }): string {
  return `VigieMorse ${input.code} ${input.name} ${input.lat.toFixed(5)},${input.lng.toFixed(5)}`;
}
