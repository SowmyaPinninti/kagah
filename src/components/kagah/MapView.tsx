import { useEffect, useRef } from "react";
import L from "leaflet";
import { mapsDirections } from "@/services/maps-links";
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
    pins.forEach((p) => {
      const label = document.createElement("div");
      const title = document.createElement("strong"); title.textContent = p.label; label.append(title);
      if (p.kind !== "place") {
        const link = document.createElement("a");
        link.textContent = "Directions in Google Maps ↗"; link.href = mapsDirections(`${p.lat},${p.lng}`);
        link.target = "_blank"; link.rel = "noreferrer"; link.style.display = "block"; label.append(link);
      }
      L.circleMarker([p.lat, p.lng], {
      radius: 8, weight: 2, color: "oklch(0.97473 0.01103 303.115)", fillOpacity: 0.9,
      fillColor: p.kind === "food" ? "oklch(0.82724 0.13153 331.532)" : p.kind === "place" ? "oklch(0.76787 0.13219 294.446)" : "oklch(0.87478 0.11253 210.327)",
    }).bindPopup(label).addTo(g);
    });
  }, [pins]);

  useEffect(() => {
    if (center) map.current?.setView(center, 12);
    else map.current?.setView([54.2, -2.5], 6);
  }, [center]);

  return <div ref={el} className="h-full w-full rounded-xl" />;
}
