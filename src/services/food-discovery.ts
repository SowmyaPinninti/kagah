import { distanceKm } from "./attraction-reference";
import { foodReferences } from "./food-reference";
import { matchesFood, type FoodCategory, type FoodPlace, type FoodResults } from "./food-types";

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
  return "world";
}
const filters: Record<FoodCategory, string[]> = {
  all: ['["amenity"~"^(restaurant|pub|ice_cream)$"]', '["shop"~"^(ice_cream|confectionery)$"]', '["amenity"="cafe"]["cuisine"~"dessert|waffle|crepe|cake|ice_cream|gelato",i]'],
  indian: ['["amenity"~"^(restaurant|fast_food)$"]["cuisine"~"indian|nepalese|bangladeshi|pakistani|sri_lankan|south_asian",i]'],
  british: ['["amenity"="pub"]', '["amenity"~"^(restaurant|fast_food)$"]["cuisine"~"british|english|scottish|welsh|irish|fish_and_chips",i]'],
  world: ['["amenity"="restaurant"]["cuisine"]'],
  dessert: ['["amenity"="ice_cream"]', '["shop"~"^(ice_cream|confectionery)$"]', '["amenity"~"^(restaurant|cafe|fast_food)$"]["cuisine"~"dessert|waffle|crepe|cake|ice_cream|gelato",i]', '["amenity"="cafe"]["name"~"dessert|waffle|gelato|ice cream",i]'],
  gelato: ['["amenity"="ice_cream"]', '["shop"="ice_cream"]', '["amenity"="cafe"]["name"~"gelato|ice cream",i]'],
  waffles: ['["amenity"~"^(restaurant|cafe|fast_food)$"]["cuisine"~"waffle|crepe",i]', '["amenity"~"^(restaurant|cafe|fast_food)$"]["name"~"waffle|crepe",i]'],
};
async function request(url: string, lat: number, lng: number, category: FoodCategory): Promise<FoodPlace[] | null> {
  const d = 5 / 110.5, x = Math.min(180, d / Math.max(0.01, Math.cos(lat * Math.PI / 180)));
  const box = [Math.max(-90, lat-d), Math.max(-180, lng-x), Math.min(90, lat+d), Math.min(180, lng+x)].map(n=>n.toFixed(5)).join(",");
  const selectors = filters[category].map(f => "nwr" + f + '["name"];').join("");
  const q = "[out:json][timeout:4][bbox:" + box + "];(" + selectors + ");out center qt 400;";
  try {
    const response = await fetch(url + "?" + new URLSearchParams({ data: q }), { signal: AbortSignal.timeout(5000), headers: { Accept: "application/json" } });
    if (!response.ok) return null;
    const payload = await response.json() as { elements?: Element[]; remark?: string };
    if (payload.remark || !Array.isArray(payload.elements)) return null;
    const data = payload.elements.flatMap((el): FoodPlace[] => {
      const t = el.tags ?? {}, p = el.center ?? { lat: el.lat, lon: el.lon };
      if (!t["name"] || typeof t["name"] !== "string" || !["node","way","relation"].includes(el.type) || !Number.isSafeInteger(el.id) ||
          typeof p.lat !== "number" || typeof p.lon !== "number" || !Number.isFinite(p.lat) || !Number.isFinite(p.lon) ||
          Math.abs(p.lat)>90 || Math.abs(p.lon)>180 || distanceKm(lat,lng,p.lat,p.lon)>5) return [];
      const kind = classifyFood(t);
      const place: FoodPlace = { id: "osm-food-" + el.type + "-" + el.id, name: t["name"], category: kind, cuisine: t["cuisine"]?.replace(/[_;]/g, " ") || (kind === "world" ? "Cuisine not listed" : kind),
        address: [t["addr:housenumber"],t["addr:street"],t["addr:city"] || t["addr:town"],t["addr:postcode"]].filter(Boolean).join(" "),
        ...(t.opening_hours ? {openingHours:t.opening_hours} : {}), lat: p.lat, lng: p.lon, source: "live", sourceUrl: "https://www.openstreetmap.org/" + el.type + "/" + el.id };
      return matchesFood(place, category) ? [place] : [];
    });
    return [...new Map(data.map(p=>[p.id,p])).values()].sort((a,b)=>distanceKm(lat,lng,a.lat!,a.lng!)-distanceKm(lat,lng,b.lat!,b.lng!)).slice(0,30);
  } catch { return null; }
}
const cache = new Map<string,{at:number,result:FoodResults}>();
export async function discoverFood(lat: number, lng: number, category: FoodCategory): Promise<FoodResults> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat)>90 || Math.abs(lng)>180) throw new Error("Invalid coordinates");
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}:${category}`;
  const previous = cache.get(key);
  if (previous && Date.now()-previous.at < 180000) return previous.result;
  const ref = foodReferences(lat,lng,category);
  const live = await request(endpoints[0]!,lat,lng,category) ?? await request(endpoints[1]!,lat,lng,category);
  const normalize = (s:string) => s.toLowerCase().replace(/[^a-z0-9]/g,"");
  const names = new Set(ref.map(p=>normalize(p.name)));
  const result = { data: [...ref,...(live ?? []).filter(p=>!names.has(normalize(p.name)))], liveAvailable: live !== null };
  if (live !== null) { if (cache.size>=100) cache.delete(cache.keys().next().value!); cache.set(key,{at:Date.now(),result}); }
  return result;
}
