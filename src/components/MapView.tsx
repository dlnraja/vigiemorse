import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import { haversineKm, type LatLng } from "../shared/geo";
import "leaflet/dist/leaflet.css";

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  color: string;
  label: string;
}

function Fit({ points }: { points: LatLng[] }) {
  const map = useMap();
  const signature = points.map((point) => `${point.lat.toFixed(3)},${point.lng.toFixed(3)}`).join("|");
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 15);
      return;
    }
    map.fitBounds(points.map((point) => [point.lat, point.lng] as [number, number]), { padding: [28, 28] });
  }, [map, signature, points]);
  return null;
}

export function MapView({ center, points, trace = [], height = 220 }: { center: LatLng; points: MapPoint[]; trace?: LatLng[]; height?: number }) {
  const nearby = points.filter((point) => haversineKm(center, point) < 8);
  const frame = nearby.length ? nearby : points.slice(0, 1);
  return (
    <div className="map-frame" style={{ height }}>
      <MapContainer center={[center.lat, center.lng]} zoom={14} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}>
        <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Fit points={frame} />
        {trace.length > 1 && <Polyline positions={trace.map((point) => [point.lat, point.lng] as [number, number])} pathOptions={{ color: "#e4b15a", weight: 3 }} />}
        {points.filter((point) => haversineKm(center, point) < 12).map((point) => (
          <CircleMarker key={point.id} center={[point.lat, point.lng]} radius={8} pathOptions={{ color: "#0c1210", weight: 1, fillColor: point.color, fillOpacity: 0.95 }}>
            <Tooltip>{point.label}</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
