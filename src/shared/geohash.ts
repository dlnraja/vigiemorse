const BASE = "0123456789bcdefghjkmnpqrstuvwxyz";

/** Précision 5 ≈ 4,9 km × 4,9 km. Le serveur ne voit que ce centre. */
export const PERIMETER_GEOHASH_PRECISION = 5;

export function encodeGeohash(lat: number, lng: number, precision = PERIMETER_GEOHASH_PRECISION): string {
  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;
  let hash = "";
  let bit = 0;
  let value = 0;
  let even = true;
  while (hash.length < precision) {
    if (even) {
      const mid = (lngMin + lngMax) / 2;
      if (lng >= mid) {
        value = (value << 1) + 1;
        lngMin = mid;
      } else {
        value <<= 1;
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        value = (value << 1) + 1;
        latMin = mid;
      } else {
        value <<= 1;
        latMax = mid;
      }
    }
    even = !even;
    bit += 1;
    if (bit === 5) {
      hash += BASE[value];
      bit = 0;
      value = 0;
    }
  }
  return hash;
}

export function geohashBounds(hash: string): { lat: number; lng: number; latError: number; lngError: number } {
  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;
  let even = true;
  for (const char of hash) {
    const index = BASE.indexOf(char);
    if (index < 0) throw new Error("geohash invalide");
    for (let bit = 4; bit >= 0; bit -= 1) {
      const set = (index >> bit) & 1;
      if (even) {
        const mid = (lngMin + lngMax) / 2;
        if (set) lngMin = mid;
        else lngMax = mid;
      } else {
        const mid = (latMin + latMax) / 2;
        if (set) latMin = mid;
        else latMax = mid;
      }
      even = !even;
    }
  }
  return {
    lat: (latMin + latMax) / 2,
    lng: (lngMin + lngMax) / 2,
    latError: (latMax - latMin) / 2,
    lngError: (lngMax - lngMin) / 2,
  };
}

export function coarseForPerimeter(lat: number, lng: number): { geohash: string; lat: number; lng: number; accuracy: number } {
  const geohash = encodeGeohash(lat, lng);
  const center = geohashBounds(geohash);
  const accuracy = Math.max(center.latError, center.lngError) * 111_000;
  return { geohash, lat: center.lat, lng: center.lng, accuracy };
}
