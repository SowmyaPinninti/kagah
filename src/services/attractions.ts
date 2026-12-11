import { MOCK_ATTRACTIONS } from "./mockData";
import { distanceKm, referenceAttractions } from "./attraction-reference";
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
  if (tags.tourism === "museum" || tags.tourism === "gallery" || tags.amenity === "arts_centre") return "museums";
  if (tags.amenity === "marketplace") return "heritage";
  if (tags.natural === "beach" || tags.leisure === "marina") return "coast";
  if (tags.leisure === "playground" || tags.tourism === "zoo" || tags.tourism === "theme_park" || tags.tourism === "aquarium" || tags.leisure === "water_park") return "family";
  if (tags.amenity === "theatre" || tags.amenity === "cinema" || ["nightclub", "pub", "bar", "restaurant"].includes(tags.amenity ?? "")) return "nightlife";
  if (tags.historic || tags.tourism === "attraction") return "heritage";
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

function buildQuery(lat: number, lng: number, categories: AttractionCategory[], radiusKm: number, explore: boolean) {
  const latDelta = radiusKm / 110.5;
  const lngDelta = Math.min(180, latDelta / Math.max(0.01, Math.cos(lat * Math.PI / 180)));
  const box = [Math.max(-90, lat - latDelta), Math.max(-180, lng - lngDelta),
    Math.min(90, lat + latDelta), Math.min(180, lng + lngDelta)].map(n => n.toFixed(5)).join(",");
  const selected = categories.length ? categories : Object.keys(OSM_FILTERS) as AttractionCategory[];
  const filters = [...new Set([...selected.flatMap(category => OSM_FILTERS[category]), ...(explore ? ['["amenity"~"^(marketplace|pub|bar|nightclub|restaurant)$"]', '["leisure"~"^(garden|water_park|playground|nature_reserve)$"]', '["tourism"~"^(aquarium|gallery)$"]', '["natural"~"^(water|wood|waterfall)$"]'] : [])])];
  // Bounding boxes are cheaper than around queries; look up only named objects.
  const selectors = filters.map(filter => `nwr${filter}[~"^name(:en)?$"~"."];`).join("\n");
  return `[out:json][timeout:4][bbox:${box}];(\n${selectors}\n);out body center qt 1000;`;
}

async function requestOverpass(lat: number, lng: number, categories: AttractionCategory[], provider: typeof PROVIDERS[number], radiusKm: number, explore: boolean): Promise<Sourced<Attraction[]> | null> {
  const query = buildQuery(lat, lng, categories, radiusKm, explore);
  try {
    const response = await fetch(`${provider.url}?${new URLSearchParams({ data: query })}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const payload = await response.json() as { elements?: OverpassElement[]; remark?: string };
    // Overpass can send a partial response with HTTP 200 after a runtime error.
    if (payload.remark || !Array.isArray(payload.elements)) return null;
    const data = payload.elements.flatMap((element): Attraction[] => {
      if (!["node", "way", "relation"].includes(element.type) || !Number.isSafeInteger(element.id) || element.id <= 0) return [];
      const tags = element.tags ?? {};
      const name = tags.name || tags["name:en"];
      const point = element.center ?? (element.lat !== undefined && element.lon !== undefined
        ? { lat: element.lat, lon: element.lon } : undefined);
      if (!name || !point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon) ||
          Math.abs(point.lat) > 90 || Math.abs(point.lon) > 180 ||
          distanceKm(lat, lng, point.lat, point.lon) > radiusKm) return [];
      const category = categoryFor(tags);
      let website: string | undefined;
      try { const url = new URL(tags.website || tags["contact:website"] || ""); if (url.protocol === "https:" || url.protocol === "http:") website = url.href; } catch { /* no website */ }
      if (categories.length && !categories.includes(category)) return [];
      return [{
        id: `osm-${element.type}-${element.id}`,
        name, category, ...(website ? {website} : {}), ...(tags.fee ? {fee:tags.fee} : {}), ...(tags.opening_hours ? {openingHours:tags.opening_hours} : {}), market: tags.amenity === "marketplace",
        detailsUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
        city: tags["addr:city"] || tags["addr:town"] || "Near your search",
        lat: point.lat, lng: point.lon,
        blurb: tags.description || tags.tourism || tags.historic || tags.leisure || "Place listed in OpenStreetMap.",
      }];
    });
    const unique = [...new Map(data.map(item => [item.id, item])).values()];
    unique.sort((a, b) => distanceKm(lat, lng, a.lat, a.lng) - distanceKm(lat, lng, b.lat, b.lng));
    return { source: "live", provider: provider.label, data: unique };
  } catch {
    return null;
  }
}

function wikiCategory(title: string): AttractionCategory | undefined {
  if (/^(list of|former)\b/i.test(title) || /\b(railway station|closed|demolished)\b/i.test(title)) return;
  if (/\b(museum|gallery|arts centre)\b/i.test(title)) return "museums";
  if (/\b(zoo|aquarium|theme park|amusement park)\b/i.test(title)) return "family";
  if (/\b(castle|abbey|cathedral|palace|monument|church|historic house|fortress)\b/i.test(title)) return "heritage";
  if (/\b(beach|marina)\b/i.test(title)) return "coast";
  if (/\b(park|gardens?|nature reserve|woodland)\b/i.test(title)) return "nature";
  if (/\b(theatre|cinema|concert hall)\b/i.test(title)) return "nightlife";
}

async function requestWikipedia(lat: number, lng: number, categories: AttractionCategory[], radiusKm: number): Promise<Sourced<Attraction[]> | null> {
  const params = new URLSearchParams({
    action: "query", list: "geosearch", gscoord: `${lat}|${lng}`,
    gsradius: String(Math.min(10000, Math.round(radiusKm * 1000))), gslimit: "100", gsnamespace: "0", format: "json", formatversion: "2",
  });
  try {
    const response = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, {
      headers: { Accept: "application/json", "User-Agent": "Kagah-Travel-Portfolio/1.0 (https://github.com/SowmyaPinninti/kagah)" },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const payload = await response.json() as { query?: { geosearch?: { pageid: number; title: string; lat: number; lon: number }[] }; error?: unknown };
    if (payload.error || !Array.isArray(payload.query?.geosearch)) return null;
    const data = payload.query.geosearch.flatMap((page): Attraction[] => {
      if (!Number.isSafeInteger(page.pageid) || page.pageid <= 0 || typeof page.title !== "string" ||
          !Number.isFinite(page.lat) || !Number.isFinite(page.lon) ||
          Math.abs(page.lat) > 90 || Math.abs(page.lon) > 180 ||
          distanceKm(lat, lng, page.lat, page.lon) > radiusKm) return [];
      const category = wikiCategory(page.title);
      if (!category || (categories.length && !categories.includes(category))) return [];
      return [{ id: `wiki-${page.pageid}`, name: page.title, category, city: "Near your search",
        lat: page.lat, lng: page.lon, detailsUrl: `https://en.wikipedia.org/?curid=${page.pageid}`,
        blurb: "Nearby Wikipedia landmark. Check visitor access and opening hours before travelling." }];
    });
    const unique = [...new Map(data.map(item => [item.id, item])).values()];
    unique.sort((a, b) => distanceKm(lat, lng, a.lat, a.lng) - distanceKm(lat, lng, b.lat, b.lng));
    return { source: "live", provider: "Wikipedia GeoSearch (landmarks)", data: unique };
  } catch { return null; }
}

async function requestAttractions(lat: number, lng: number, categories: AttractionCategory[], radiusKm: number, explore: boolean): Promise<Sourced<Attraction[]>> {
  const primary = await requestOverpass(lat, lng, categories, PROVIDERS[0], radiusKm, explore);
  if (primary) return primary;
  // Independent providers with bounded parallel requests keep the total deadline near 10 seconds.
  const [wiki, backup] = await Promise.all([
    requestWikipedia(lat, lng, categories, radiusKm),
    requestOverpass(lat, lng, categories, PROVIDERS[1], radiusKm, explore),
  ]);
  if (backup?.data.length) return backup;
  if (wiki?.data.length) return wiki;
  const reference = referenceAttractions(lat, lng, categories, radiusKm);
  if (reference) return reference;
  if (backup || wiki) return (backup ?? wiki)!;
  throw new Error("The attraction search service is temporarily busy or unavailable. Please try again.");
}

/** Nearby named places from independent providers; reference data is never marked live. */
export async function findNearbyAttractions(
  lat: number,
  lng: number,
  categories: AttractionCategory[] = [],
  radiusKm = RADIUS_KM, explore = false,
): Promise<Sourced<Attraction[]>> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new Error("A valid latitude and longitude are required.");
  }
  if (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 81) throw new Error("Invalid radius");
  const sorted = [...new Set(categories)].sort();
  const key = `${lat},${lng}:${sorted.join(",")}:${radiusKm}:${explore}`;
  const existing = cache.get(key);
  if (existing && existing.expires > Date.now()) return existing.result;
  const inflight = pending.get(key);
  if (inflight) return inflight;
  const promise = requestAttractions(lat, lng, sorted, radiusKm, explore);
  pending.set(key, promise);
  try {
    const result = await promise;
    // Do not cache a reference fallback; the retry action should really retry live providers.
    if (result.source === "live") {
      if (cache.size >= 100) cache.delete(cache.keys().next().value!);
      cache.set(key, { expires: Date.now() + CACHE_TTL, result });
    }
    return result;
  } finally {
    pending.delete(key);
  }
}
