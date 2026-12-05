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
  if (tags.historic || tags.tourism === "attraction") return "heritage";
  if (tags.tourism === "museum" || tags.amenity === "arts_centre") return "museums";
  if (tags.natural === "beach" || tags.leisure === "marina") return "coast";
  if (tags.leisure === "playground" || tags.tourism === "zoo" || tags.tourism === "theme_park") return "family";
  if (tags.amenity === "theatre" || tags.amenity === "cinema" || tags.amenity === "nightclub") return "nightlife";
  return "nature";
}

/** Nearby points of interest from OpenStreetMap via a read-only Overpass query. No admission prices or ratings are inferred. */
export async function findNearbyAttractions(
  lat: number,
  lng: number,
  categories: AttractionCategory[] = [],
): Promise<Sourced<Attraction[]>> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new Error("A valid latitude and longitude are required.");
  }
  const selected = categories.length ? categories : Object.keys(OSM_FILTERS) as AttractionCategory[];
  const filters = [...new Set(selected.flatMap((category) => OSM_FILTERS[category]))];
  const selectors = filters.map((filter) => `nwr(around:5000,${lat},${lng})${filter};`).join("\n");
  const query = `[out:json][timeout:20];(\n${selectors}\n);out center tags;`;
  const response = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw new Error("The OpenStreetMap place search is temporarily unavailable. Please try again.");
  const payload = await response.json() as { elements?: OverpassElement[] };
  const data = (payload.elements ?? []).flatMap((element): Attraction[] => {
    const tags = element.tags ?? {};
    const name = tags.name || tags["name:en"];
    const point = element.center ?? (element.lat !== undefined && element.lon !== undefined ? { lat: element.lat, lon: element.lon } : undefined);
    if (!name || !point) return [];
    const category = categoryFor(tags);
    if (categories.length && !categories.includes(category)) return [];
    return [{
      id: `osm-${element.type}-${element.id}`,
      name,
      category,
      city: tags["addr:city"] || tags["addr:town"] || "Near your search",
      lat: point.lat,
      lng: point.lon,
      blurb: tags.description || tags.tourism || tags.historic || tags.leisure || "Place listed in OpenStreetMap.",
    }];
  });
  const unique = [...new Map(data.map((item) => [item.id, item])).values()];
  return { source: "live", provider: "OpenStreetMap (Overpass API)", data: unique };
}
