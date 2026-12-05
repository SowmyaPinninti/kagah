import { MOCK_ATTRACTIONS } from "./mockData";
import type { Attraction, AttractionCategory, Sourced } from "./types";

export function findAttractions(opts: { city?: string; categories?: AttractionCategory[] }): Sourced<Attraction[]> {
  const data = MOCK_ATTRACTIONS.filter((a) =>
    (!opts.city || a.city.toLowerCase() === opts.city.toLowerCase()) &&
    (!opts.categories?.length || opts.categories.includes(a.category)));
  return { source: "mock", provider: "sample attractions", data };
}

const OSM_FILTERS: Record<AttractionCategory, string[]> = {
  heritage: ['["historic"]', '["tourism"="museum"]', '["tourism"="attraction"]'],
  nature: ['["leisure"="park"]', '["natural"="wood"]', '["leisure"="nature_reserve"]'],
  museums: ['["tourism"="museum"]', '["amenity"="arts_centre"]'],
  coast: ['["natural"="beach"]', '["leisure"="marina"]'],
  family: ['["leisure"="playground"]', '["tourism"="zoo"]', '["tourism"="theme_park"]'],
  nightlife: ['["amenity"="theatre"]', '["amenity"="cinema"]', '["amenity"="nightclub"]'],
};

type OverpassElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

function categoryFor(tags: Record<string, string>): AttractionCategory {
  if (tags.tourism === "museum" || tags.amenity === "arts_centre") return "museums";
  if (tags.historic || tags.tourism === "attraction") return "heritage";
  if (tags.natural === "beach" || tags.leisure === "marina") return "coast";
  if (tags.leisure === "playground" || tags.tourism === "zoo" || tags.tourism === "theme_park") return "family";
  if (tags.amenity === "theatre" || tags.amenity === "cinema" || tags.amenity === "nightclub") return "nightlife";
  return "nature";
}

const PROVIDERS = [
  { url: "https://overpass-api.de/api/interpreter", label: "OpenStreetMap (Overpass API)" },
  { url: "https://overpass.private.coffee/api/interpreter", label: "OpenStreetMap (Private.coffee Overpass)" },
] as const;
const CACHE_TTL = 5 * 60_000;
const cache = new Map<string, { expires: number; result: Sourced<Attraction[]> }>();
const pending = new Map<string, Promise<Sourced<Attraction[]>>>();
const RADIUS_KM = 5;

function distanceKm(lat: number, lng: number, toLat: number, toLng: number) {
  const radians = Math.PI / 180;
  const a = Math.sin((toLat - lat) * radians / 2) ** 2 +
    Math.cos(lat * radians) * Math.cos(toLat * radians) * Math.sin((toLng - lng) * radians / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
}

function buildQuery(lat: number, lng: number, categories: AttractionCategory[]) {
  const latDelta = RADIUS_KM / 110.5;
  const lngDelta = Math.min(180, latDelta / Math.max(0.01, Math.cos(lat * Math.PI / 180)));
  const box = [Math.max(-90, lat - latDelta), Math.max(-180, lng - lngDelta),
    Math.min(90, lat + latDelta), Math.min(180, lng + lngDelta)].map(n => n.toFixed(5)).join(",");
  const selected = categories.length ? categories : Object.keys(OSM_FILTERS) as AttractionCategory[];
  const filters = [...new Set(selected.flatMap(category => OSM_FILTERS[category]))];
  // Bounding boxes are cheaper than around queries; look up only named objects.
  const selectors = filters.map(filter => `nwr(${box})${filter}[~"^name(:en)?$"~"."];`).join("\n");
  return `[out:json][timeout:6];(\n${selectors}\n);out body center qt 1000;`;
}

async function requestAttractions(lat: number, lng: number, categories: AttractionCategory[]): Promise<Sourced<Attraction[]>> {
  const query = buildQuery(lat, lng, categories);
  for (const provider of PROVIDERS) {
    try {
      const response = await fetch(provider.url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) continue;
      const payload = await response.json() as { elements?: OverpassElement[]; remark?: string };
      // Overpass can send a partial response with HTTP 200 after a runtime error.
      if (payload.remark || !Array.isArray(payload.elements)) continue;
      const data = payload.elements.flatMap((element): Attraction[] => {
        const tags = element.tags ?? {};
        const name = tags.name || tags["name:en"];
        const point = element.center ?? (element.lat !== undefined && element.lon !== undefined
          ? { lat: element.lat, lon: element.lon } : undefined);
        if (!name || !point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon) ||
            Math.abs(point.lat) > 90 || Math.abs(point.lon) > 180 ||
            distanceKm(lat, lng, point.lat, point.lon) > RADIUS_KM) return [];
        const category = categoryFor(tags);
        if (categories.length && !categories.includes(category)) return [];
        return [{
          id: `osm-${element.type}-${element.id}`,
          name, category,
          city: tags["addr:city"] || tags["addr:town"] || "Near your search",
          lat: point.lat, lng: point.lon,
          blurb: tags.description || tags.tourism || tags.historic || tags.leisure || "Place listed in OpenStreetMap.",
        }];
      });
      const unique = [...new Map(data.map(item => [item.id, item])).values()];
      unique.sort((a, b) => distanceKm(lat, lng, a.lat, a.lng) - distanceKm(lat, lng, b.lat, b.lng));
      return { source: "live", provider: provider.label, data: unique };
    } catch {
      // Try the other public instance once; never replace unavailable results with sample data.
    }
  }
  throw new Error("The attraction search service is temporarily busy or unavailable. Please try again.");
}

/** Nearby named places from OpenStreetMap; no unverified admission prices or ratings. */
export async function findNearbyAttractions(
  lat: number,
  lng: number,
  categories: AttractionCategory[] = [],
): Promise<Sourced<Attraction[]>> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new Error("A valid latitude and longitude are required.");
  }
  const sorted = [...new Set(categories)].sort();
  const key = `${lat},${lng}:${sorted.join(",")}`;
  const existing = cache.get(key);
  if (existing && existing.expires > Date.now()) return existing.result;
  const inflight = pending.get(key);
  if (inflight) return inflight;
  const promise = requestAttractions(lat, lng, sorted);
  pending.set(key, promise);
  try {
    const result = await promise;
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    cache.set(key, { expires: Date.now() + CACHE_TTL, result });
    return result;
  } finally {
    pending.delete(key);
  }
}
