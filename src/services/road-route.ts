import type { GeoLocation, Sourced } from "./types";

export type RoadRoute = { distanceKm: number; durationMin: number };
const provider = "OSRM / OpenStreetMap (FOSSGIS)";
const cache = new Map<string, { until: number; result: Sourced<RoadRoute | null> }>();
let lastRequest = -Infinity;

/** Best-effort, low-volume road routing; no traffic or live fare data. */
export async function getRoadRoute(from: GeoLocation, to: GeoLocation): Promise<Sourced<RoadRoute | null>> {
  for (const p of [from, to]) {
    if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng) || Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180) {
      throw new Error("Invalid routing coordinates.");
    }
  }
  const key = [from, to].map((p) => `${p.lng.toFixed(4)},${p.lat.toFixed(4)}`).join(";");
  const cached = cache.get(key);
  if (cached && cached.until > Date.now()) return cached.result;
  if (Date.now() - lastRequest < 1100) throw new Error("Route service is busy. Please try again shortly.");
  lastRequest = Date.now();
  const response = await fetch(`https://routing.openstreetmap.de/routed-car/route/v1/driving/${key}?overview=false&steps=false&generate_hints=false`, {
    headers: { "User-Agent": "Kagah-Travel-Portfolio/1.0" },
    signal: AbortSignal.timeout(10000),
  });
  const payload = await response.json() as { code?: string; routes?: { distance?: number; duration?: number }[] };
  if (!response.ok && payload.code !== "NoRoute") throw new Error("Road routing is temporarily unavailable.");
  const route = payload.routes?.[0];
  if (payload.code !== "NoRoute" && payload.code !== "Ok") throw new Error("Road routing could not complete.");
  let data: RoadRoute | null = null;
  if (payload.code === "Ok") {
    if (!route || typeof route.distance !== "number" || !Number.isFinite(route.distance) || route.distance < 0 ||
      typeof route.duration !== "number" || !Number.isFinite(route.duration) || route.duration < 0) {
      throw new Error("Road routing returned an invalid response.");
    }
    data = { distanceKm: Math.round(route.distance / 100) / 10, durationMin: Math.round(route.duration / 60) };
  }
  const result: Sourced<RoadRoute | null> = { provider, source: "live", data };
  if (cache.size >= 100) cache.delete(cache.keys().next().value!);
  cache.set(key, { until: Date.now() + 10 * 60 * 1000, result });
  return result;
}
