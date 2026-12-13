export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_KM = 6371.0088;

export function haversineKm(a: LatLng, b: LatLng): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const lat1 = rad(a.lat);
  const lat2 = rad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface Ranked<T> {
  item: T;
  distanceKm: number;
}

export function nearest<T extends LatLng & { id: string }>(
  origin: LatLng,
  items: T[],
  limit: number,
): { ranked: Ranked<T>[]; radiusKm: number } {
  const ranked = items
    .map((item) => ({ item, distanceKm: haversineKm(origin, item) }))
    .sort((a, b) => a.distanceKm - b.distanceKm || a.item.id.localeCompare(b.item.id));
  const sliced = ranked.slice(0, Math.max(0, limit));
  return { ranked: sliced, radiusKm: sliced.length ? sliced[sliced.length - 1].distanceKm : 0 };
}

export function isDispatchableHelper<T extends { status: string }>(item: T): boolean {
  return item.status === "verified";
}
