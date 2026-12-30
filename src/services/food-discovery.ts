import { distanceKm } from "./attraction-reference";
import { foodReferences, verifiedCuisine } from "./food-reference";
import { matchesFood, type FoodCategory, type FoodPlace, type FoodResults } from "./food-types";
import { discoverRegisteredFood } from "./food-fsa";

type Element = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };
const endpoints = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
export function classifyFood(tags: Record<string, string>): FoodPlace["category"] {
  const cuisines = (tags["cuisine"] ?? "").toLowerCase();
  const name = (tags["name"] ?? "").toLowerCase();
  if (/waffle|crepe|crêpe/.test(cuisines + " " + name)) return "waffles";
  if (tags["shop"] === "ice_cream" || tags["amenity"] === "ice_cream" || /ice.cream|gelato/.test(cuisines + " " + name)) return "gelato";
  if (tags["shop"] === "confectionery" || /dessert|cake|patisserie/.test(cuisines + " " + name)) return "dessert";
  if (/indian|nepalese|bangladeshi|pakistani|sri.lankan|south.asian/.test(cuisines)) return "indian";
  if (tags["amenity"] === "pub" || /british|english|scottish|welsh|irish|fish_and_chips/.test(cuisines)) return "british";
  return cuisines ? "world" : "unclassified";
}
const filters: Record<FoodCategory, string[]> = {
  all: ['["amenity"~"^(restaurant|pub|cafe|fast_food|food_court|ice_cream)$"]', '["shop"~"^(ice_cream|confectionery)$"]'],
  indian: ['["amenity"~"^(restaurant|fast_food)$"]["cuisine"~"indian|nepalese|bangladeshi|pakistani|sri_lankan|south_asian",i]'],
  british: ['["amenity"="pub"]', '["amenity"~"^(restaurant|fast_food)$"]["cuisine"~"british|english|scottish|welsh|irish|fish_and_chips",i]'],
  world: ['["amenity"~"^(restaurant|fast_food|cafe)$"]["cuisine"]'],
  dessert: ['["amenity"="ice_cream"]', '["shop"~"^(ice_cream|confectionery)$"]', '["amenity"~"^(restaurant|cafe|fast_food)$"]["cuisine"~"dessert|waffle|crepe|cake|ice_cream|gelato",i]', '["amenity"="cafe"]["name"~"dessert|waffle|gelato|ice cream",i]'],
  gelato: ['["amenity"="ice_cream"]', '["shop"="ice_cream"]', '["amenity"="cafe"]["name"~"gelato|ice cream",i]'],
  waffles: ['["amenity"~"^(restaurant|cafe|fast_food)$"]["cuisine"~"waffle|crepe",i]', '["amenity"~"^(restaurant|cafe|fast_food)$"]["name"~"waffle|crepe",i]'],
};
async function request(url: string, lat: number, lng: number, category: FoodCategory, radiusKm: number): Promise<FoodPlace[] | null> {
  const around = `(around:${Math.round(radiusKm * 1000)},${lat},${lng})`;
  const selectors = filters[category].map(f => "nwr" + around + f + '["name"];').join("");
  const q = "[out:json][timeout:8];(" + selectors + ");out center qt 1000;";
  try {
    const response = await fetch(url + "?" + new URLSearchParams({ data: q }), { signal: AbortSignal.timeout(10000), headers: { Accept: "application/json" } });
    if (!response.ok) { console.warn("Food map provider HTTP", response.status); return null; }
    const payload = await response.json() as { elements?: Element[]; remark?: string };
    if (payload.remark || !Array.isArray(payload.elements)) { console.warn("Food map provider incomplete or invalid response"); return null; }
    const data = payload.elements.flatMap((el): FoodPlace[] => {
      const t = el.tags ?? {}, p = el.center ?? { lat: el.lat, lon: el.lon };
      if (!t["name"] || typeof t["name"] !== "string" || !["node","way","relation"].includes(el.type) || !Number.isSafeInteger(el.id) ||
          typeof p.lat !== "number" || typeof p.lon !== "number" || !Number.isFinite(p.lat) || !Number.isFinite(p.lon) ||
          Math.abs(p.lat)>90 || Math.abs(p.lon)>180 || distanceKm(lat,lng,p.lat,p.lon)>radiusKm) return [];
      const kind = classifyFood(t);
      const place: FoodPlace = { id: "osm-food-" + el.type + "-" + el.id, name: t["name"], category: kind, cuisine: t["cuisine"]?.replace(/[_;]/g, " ") || (kind === "unclassified" || kind === "world" ? "Cuisine not listed" : kind),
        address: [t["addr:housenumber"],t["addr:street"],t["addr:city"] || t["addr:town"],t["addr:postcode"]].filter(Boolean).join(" "),
        ...(t["opening_hours"] ? {openingHours:t["opening_hours"]} : {}), lat: p.lat, lng: p.lon, source: "live", provider: "osm", sourceUrl: "https://www.openstreetmap.org/" + el.type + "/" + el.id };
      const verified = verifiedCuisine(place);
      return matchesFood(verified, category) ? [verified] : [];
    });
    return [...new Map(data.map(p=>[p.id,p])).values()].sort((a,b)=>distanceKm(lat,lng,a.lat!,a.lng!)-distanceKm(lat,lng,b.lat!,b.lng!)).slice(0,60);
  } catch (error) { console.warn("Food map provider request failed", error instanceof Error ? error.name : "UnknownError"); return null; }
}
const cache = new Map<string, { at: number; result: FoodResults }>();
const pending = new Map<string, Promise<FoodResults>>();
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

async function searchFood(lat: number, lng: number, category: FoodCategory, radiusMiles: number): Promise<FoodResults> {
  const radiusKm = radiusMiles * 1.609344;
  const ref = foodReferences(lat, lng, category, radiusKm);
  let live = await request(endpoints[0]!, lat, lng, category, radiusKm);
  let provider: FoodResults["provider"] = live === null ? "none" : "osm";
  let limited = false;
  if (!live?.length) {
    // A second map endpoint and an independent register can recover empty or failed searches.
    // FSA does not publish cuisine tags, so do not present unverified category matches.
    const [alternate, registered] = await Promise.all([
      request(endpoints[1]!, lat, lng, category, radiusKm),
      category === "all" ? discoverRegisteredFood(lat, lng, radiusMiles) : Promise.resolve(null),
    ]);
    if (alternate?.length) { live = alternate; provider = "osm"; }
    else if (registered?.length) { live = registered.map(verifiedCuisine); provider = "fsa"; limited = true; }
    else {
      limited = live === null || alternate === null || (category === "all" && registered === null);
      if (live !== null || alternate !== null) { live = []; provider = "osm"; }
      else if (registered !== null) { live = []; provider = "fsa"; limited = true; }
    }
  }
  // Reuse recent positively classified OSM results from a broader search.
  // Do not claim cached data is current or infer cuisine from the FSA business name.
  const broader = cache.get(`${lat.toFixed(4)},${lng.toFixed(4)}:all:${radiusMiles}`);
  const recovered = category !== "all" && !live?.length && broader && Date.now() - broader.at < 180000
    ? broader.result.data.filter(p => p.source === "live" && p.provider === "osm" && matchesFood(p, category)).map(p => ({...p, source: "reference" as const})) : [];
  const names = new Set([...(live ?? []), ...recovered].map(p => normalize(p.name)));
  // Known-distance live listings first; reference venues are city-level examples.
  return { data: [...(live ?? []), ...recovered, ...ref.filter(p => !names.has(normalize(p.name)))], liveAvailable: live !== null && recovered.length === 0, provider: recovered.length ? "none" : provider, limited: limited || recovered.length > 0, ...(recovered.length ? {cached:true} : {}), radiusMiles };
}

export async function discoverFood(lat: number, lng: number, category: FoodCategory, radiusMiles = 5): Promise<FoodResults> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Error("Invalid coordinates");
  if (![1, 3, 5, 10, 20].includes(radiusMiles)) throw new Error("Invalid food search radius");
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}:${category}:${radiusMiles}`;
  const previous = cache.get(key);
  if (previous && Date.now() - previous.at < 180000) return previous.result;
  const existing = pending.get(key);
  if (existing) return existing;
  const task = searchFood(lat, lng, category, radiusMiles);
  pending.set(key, task);
  try {
    const result = await task;
    if (result.data.some(p => p.source === "live")) {
      if (cache.size >= 100) cache.delete(cache.keys().next().value!);
      cache.set(key, { at: Date.now(), result });
    }
    return result;
  } finally { pending.delete(key); }
}
