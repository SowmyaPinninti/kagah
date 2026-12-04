import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface MapPin { lat: number; lng: number; label: string; kind?: "attraction" | "food" | "place" }

export default function MapView({ pins, center }: { pins: MapPin[]; center?: [number, number] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current).setView([54.2, -2.5], 6);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap contributors", maxZoom: 18 }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => { map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const g = layer.current; if (!g || !map.current) return;
    g.clearLayers();
    pins.forEach((p) => L.circleMarker([p.lat, p.lng], {
      radius: 8, weight: 2, color: "#fff", fillOpacity: 0.9,
      fillColor: p.kind === "food" ? "oklch(0.68 0.15 40)" : p.kind === "place" ? "oklch(0.55 0.08 230)" : "oklch(0.36 0.07 160)",
    }).bindPopup(p.label).addTo(g));
    if (center) map.current.setView(center, 12);
  }, [pins, center]);

  return <div ref={el} className="h-full w-full rounded-xl" />;
}
