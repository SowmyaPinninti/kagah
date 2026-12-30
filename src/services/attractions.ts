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

function isMarket(tags:Record<string,string>) {
  if(tags["amenity"]==="marketplace" || tags["shop"]==="marketplace" || tags["building"]==="marketplace" || tags["shop"]==="supermarket" || (tags["shop"]==="convenience" && /\b(tesco|sainsbury|asda|aldi|lidl|morrisons|waitrose|co-op|coop|m&s|marks and spencer|iceland)\b/i.test(tags["brand"]??tags["name"]??""))) return true;
  const name=tags["name"]??tags["name:en"]??"";
  return /\b(market hall|covered market|indoor market|retail market|farmers.? market|street market|market place|marketplace|public market)\b/i.test(name) && !/\b(old|former|supermarket|car park|cinema|theatre)\b/i.test(name) && !["supermarket","convenience"].includes(tags["shop"]??"") && !["cinema","theatre"].includes(tags["amenity"]??"");
}
function categoryFor(tags: Record<string, string>): AttractionCategory {
  if (["nightclub", "pub", "bar"].includes(tags["amenity"] ?? "") || tags["leisure"] === "dance" || tags["club"] === "music" || (tags["amenity"] === "restaurant" && (tags["bar"] === "yes" || /\b(resto[- ]?bar|restaurant[- &]+bar|bar[- &]+restaurant)\b/i.test(tags["name"] ?? "")))) return "nightlife";
  if (tags["tourism"] === "museum" || tags["tourism"] === "gallery" || tags["amenity"] === "arts_centre") return "museums";
  if (isMarket(tags)) return "heritage";
  if (tags["natural"] === "beach" || tags["leisure"] === "marina") return "coast";
  if (tags["leisure"] === "playground" || tags["tourism"] === "zoo" || tags["tourism"] === "theme_park" || tags["tourism"] === "aquarium" || tags["leisure"] === "water_park") return "family";
  if (tags["amenity"] === "theatre" || tags["amenity"] === "cinema" || ["nightclub", "pub", "bar"].includes(tags["amenity"] ?? "")) return "nightlife";
  if (tags["historic"] || tags["tourism"] === "attraction") return "heritage";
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
type ExploreCategory = AttractionCategory | "markets";
const EXTRA: Record<ExploreCategory,string[]> = {heritage:[],nature:['["leisure"~"^(garden|nature_reserve)$"]', '["natural"~"^(water|wood|waterfall)$"]'],museums:['["tourism"="gallery"]'],coast:[],family:['["leisure"="water_park"]','["tourism"="aquarium"]'],nightlife:['["amenity"~"^(pub|bar|nightclub)$"]','["amenity"="restaurant"]["bar"="yes"]','["amenity"="restaurant"]["name"~"resto.?bar|restaurant.*bar|bar.*restaurant",i]','["leisure"="dance"]','["club"="music"]'],markets:['["shop"="supermarket"]','["shop"="convenience"]["name"~"Tesco|Sainsbury|Asda|Aldi|Lidl|Morrisons|Waitrose|Co-op|Iceland|Marks and Spencer",i]','["amenity"="marketplace"]','["shop"="marketplace"]','["building"="marketplace"]','["name"~"market hall|covered market|indoor market|retail market|farmers.? market|street market|public market",i]']};

function buildQuery(lat: number, lng: number, categories: AttractionCategory[], radiusKm: number, explore: boolean, exploreCategory?: ExploreCategory, hallsOnly = false) {
  const latDelta = radiusKm / 110.5;
  const lngDelta = Math.min(180, latDelta / Math.max(0.01, Math.cos(lat * Math.PI / 180)));
  const box = [Math.max(-90, lat - latDelta), Math.max(-180, lng - lngDelta),
    Math.min(90, lat + latDelta), Math.min(180, lng + lngDelta)].map(n => n.toFixed(5)).join(",");
  const selected = categories.length ? categories : Object.keys(OSM_FILTERS) as AttractionCategory[];
  const filters = [...new Set(exploreCategory === "markets" ? (hallsOnly ? EXTRA.markets.slice(2) : EXTRA.markets) : [...(exploreCategory ? OSM_FILTERS[exploreCategory] : selected.flatMap(category => OSM_FILTERS[category])), ...(explore ? (exploreCategory ? EXTRA[exploreCategory] : Object.values(EXTRA).flat()) : [])])];
  // Bounding boxes are cheaper than around queries; look up only named objects.
  const selectors = filters.map(filter => `nwr${filter}[~"^name(:en)?$"~"."];`).join("\n");
  return `[out:json][timeout:4][bbox:${box}];(\n${selectors}\n);out body center qt 1000;`;
}

async function requestOverpass(lat: number, lng: number, categories: AttractionCategory[], provider: typeof PROVIDERS[number], radiusKm: number, explore: boolean, exploreCategory?: ExploreCategory, hallsOnly = false): Promise<Sourced<Attraction[]> | null> {
  const query = buildQuery(lat, lng, categories, radiusKm, explore, exploreCategory, hallsOnly);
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
      const name = tags["name"] || tags["name:en"];
      const point = element.center ?? (element.lat !== undefined && element.lon !== undefined
        ? { lat: element.lat, lon: element.lon } : undefined);
      if (!name || !point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon) ||
          Math.abs(point.lat) > 90 || Math.abs(point.lon) > 180 ||
          distanceKm(lat, lng, point.lat, point.lon) > radiusKm) return [];
      const category = categoryFor(tags);
      if (exploreCategory && (exploreCategory === "markets" ? !isMarket(tags) : category !== exploreCategory || isMarket(tags))) return [];
      let website: string | undefined;
      try { const url = new URL(tags["website"] || tags["contact:website"] || ""); if (url.protocol === "https:" || url.protocol === "http:") website = url.href; } catch { /* no website */ }
      if (exploreCategory !== "markets" && categories.length && !categories.includes(category)) return [];
      return [{
        id: `osm-${element.type}-${element.id}`,
        name, category, ...(website ? {website} : {}), ...(tags["fee"] ? {fee:tags["fee"]} : {}), ...(tags["opening_hours"] ? {openingHours:tags["opening_hours"]} : {}), market: isMarket(tags),
        detailsUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
        city: tags["addr:city"] || tags["addr:town"] || "Near your search",
        lat: point.lat, lng: point.lon,
        blurb: tags["description"] || (tags["shop"] === "supermarket" || tags["shop"] === "convenience" ? "Retail supermarket / grocery store" : undefined) || (category === "nightlife" ? (tags["amenity"] || tags["leisure"] || tags["club"] || "Nightlife venue").replaceAll("_"," ") : undefined) || tags["tourism"] || tags["historic"] || tags["leisure"] || "Place listed in OpenStreetMap.",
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
  if (/\b(theatre|cinema|concert hall|nightclub|pub|public house|cocktail bar|restobar|restaurant and bar)\b/i.test(title)) return "nightlife";
  return undefined;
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
    return { source: "live", provider: "Wikipedia GeoSearch (landmarks; coverage up to 6.2 miles)", data: unique };
  } catch { return null; }
}

// GeoSearch has a 10 km radius limit. Sample the wider area with bounded parallel queries.
async function widerWikipedia(lat:number,lng:number,categories:AttractionCategory[],radiusKm:number) {
  if(radiusKm <= 10) return requestWikipedia(lat,lng,categories,radiusKm);
  const offset=radiusKm*0.65;
  const points=[[lat,lng],[lat+offset/111,lng],[lat-offset/111,lng],[lat,lng+offset/(111*Math.max(0.1,Math.cos(lat*Math.PI/180)))],[lat,lng-offset/(111*Math.max(0.1,Math.cos(lat*Math.PI/180)))]];
  const results=await Promise.all(points.filter(p=>Math.abs(p[0]!)<=90&&Math.abs(p[1]!)<=180).map(p=>requestWikipedia(p[0]!,p[1]!,categories,10)));
  if(!results.some(Boolean))return null;
  const data=[...new Map(results.flatMap(r=>r?.data??[]).filter(p=>distanceKm(lat,lng,p.lat,p.lng)<=radiusKm).map(p=>[p.id,p])).values()].sort((a,b)=>distanceKm(lat,lng,a.lat,a.lng)-distanceKm(lat,lng,b.lat,b.lng));
  return {source:"live" as const,provider:"Wikipedia GeoSearch (sampled wider area)",data};
}

// Independent UK Food Standards Agency register; hygiene scores are not customer reviews.
// Discover business type identifiers dynamically rather than relying on fixed IDs.
async function foodBusinessRegister(lat:number,lng:number,radiusKm:number,kind:"nightlife"|"markets"):Promise<Sourced<Attraction[]>|null>{
  const headers={"x-api-version":"2",Accept:"application/json"};
  const base="https://api.ratings.food.gov.uk/";
  const get=async(path:string)=>{const response=await fetch(base+path,{headers,signal:AbortSignal.timeout(4500)});if(!response.ok)throw new Error("Register unavailable");return response.json();};
  try{
    const types=await get("BusinessTypes") as {businessTypes?:{BusinessTypeId:number;BusinessTypeName:string}[]};
    const candidates=(types.businessTypes??[]).filter(t=>(kind === "markets" ? /supermarket|hypermarket/i : /pub.*bar.*nightclub/i).test(t.BusinessTypeName));
    const responses=await Promise.all(candidates.map(async t=>{
      try{
        const params=new URLSearchParams({latitude:String(lat),longitude:String(lng),maxDistanceLimit:String(radiusKm/1.609344),businessTypeId:String(t.BusinessTypeId),sortOptionKey:"distance",pageNumber:"1",pageSize:"100"});
        return await get("Establishments?"+params) as {establishments?:{FHRSID:number;BusinessName:string;BusinessType:string;AddressLine3?:string;AddressLine4?:string;PostCode?:string;geocode?:{latitude:string|number;longitude:string|number}}[]};
      }catch{return null;}
    }));
    if(!responses.some(Boolean))return null;
    const data:Attraction[]=responses.flatMap(r=>(r?.establishments??[]).flatMap((v):Attraction[]=>{
      const x=v.geocode?.latitude,y=v.geocode?.longitude;
      if(x==null||y==null||String(x).trim()===""||String(y).trim()==="")return [];
      const pLat=Number(x),pLng=Number(y);
      if(!v.BusinessName||!Number.isSafeInteger(v.FHRSID)||!Number.isFinite(pLat)||!Number.isFinite(pLng)||Math.abs(pLat)>90||Math.abs(pLng)>180||distanceKm(lat,lng,pLat,pLng)>radiusKm)return [];
      return [{id:"fsa-"+v.FHRSID,name:v.BusinessName,category:kind === "markets" ? "heritage" : "nightlife",market:kind === "markets",city:v.AddressLine4||v.AddressLine3||v.PostCode||"Near your search",lat:pLat,lng:pLng,blurb:v.BusinessType+" · Food Standards Agency register; confirm current opening hours with the venue.",detailsUrl:"https://ratings.food.gov.uk/business/"+v.FHRSID}];
    }));
    return {source:"live",provider:"Food Standards Agency register",data:[...new Map(data.map(v=>[v.id,v])).values()].sort((a,b)=>distanceKm(lat,lng,a.lat,a.lng)-distanceKm(lat,lng,b.lat,b.lng))};
  }catch{return null;}
}

async function requestAttractions(lat: number, lng: number, categories: AttractionCategory[], radiusKm: number, explore: boolean, exploreCategory?: ExploreCategory): Promise<Sourced<Attraction[]>> {
  if (exploreCategory === "markets") {
    // Query halls separately so large supermarket result sets cannot crowd them out.
    const [primary, halls, register] = await Promise.all([
      requestOverpass(lat,lng,categories,PROVIDERS[0],radiusKm,explore,"markets"),
      requestOverpass(lat,lng,categories,PROVIDERS[1],radiusKm,explore,"markets",true),
      foodBusinessRegister(lat,lng,radiusKm,"markets"),
    ]);
    const data:Attraction[]=[];
    const normalize=(name:string)=>name.toLowerCase().replace(/[^a-z0-9]/g,"");
    for(const item of [...(register?.data??[]),...(primary?.data??[]),...(halls?.data??[])]) {
      const i=data.findIndex(p=>p.id===item.id || (normalize(p.name)===normalize(item.name)&&distanceKm(p.lat,p.lng,item.lat,item.lng)<0.3));
      if(i<0)data.push(item);else data[i]={...data[i],...item};
    }
    let includedReference=false;
    if(distanceKm(lat,lng,52.707642,-2.756487)<=radiusKm && !data.some(p=>/market hall|covered market/i.test(p.name)&&distanceKm(p.lat,p.lng,52.707642,-2.756487)<0.3)){
      includedReference=true;
      data.push({id:"ref-shrewsbury-market-hall",name:"Shrewsbury Market Hall",category:"heritage",market:true,city:"Shrewsbury",lat:52.707642,lng:-2.756487,website:"https://www.shrewsburymarkethall.co.uk/visit/",detailsUrl:"https://en.wikipedia.org/wiki/Shrewsbury_Market_Hall",blurb:"Reference listing · Indoor retail market with independent traders; check official site for trading days and hours."});
    }
    if(data.length||primary||halls||register)return {source:includedReference?"reference":"live",provider:includedReference?"Market sources + source-linked reference":"OpenStreetMap / Food Standards Agency",data:data.sort((a,b)=>distanceKm(lat,lng,a.lat,a.lng)-distanceKm(lat,lng,b.lat,b.lng))};
    throw new Error("Market search is temporarily unavailable. Please try again.");
  }
  const registerPromise = exploreCategory === "nightlife" ? foodBusinessRegister(lat,lng,radiusKm,exploreCategory) : Promise.resolve(null);
  const primary = await requestOverpass(lat, lng, categories, PROVIDERS[0], radiusKm, explore, exploreCategory);
  const register = await registerPromise;
  if(register?.data.length){
    const data=[...register.data];
    for(const item of [...(primary?.data??[])]){if(!data.some(p=>p.name.toLowerCase().replace(/[^a-z0-9]/g,"")===item.name.toLowerCase().replace(/[^a-z0-9]/g,"") && distanceKm(p.lat,p.lng,item.lat,item.lng)<0.3))data.push(item);else {const i=data.findIndex(p=>p.name.toLowerCase().replace(/[^a-z0-9]/g,"")===item.name.toLowerCase().replace(/[^a-z0-9]/g,"") && distanceKm(p.lat,p.lng,item.lat,item.lng)<0.3);data[i]=item;}}
    return {source:"live",provider:primary?"OpenStreetMap + Food Standards Agency":"Food Standards Agency register",data:data.sort((a,b)=>distanceKm(lat,lng,a.lat,a.lng)-distanceKm(lat,lng,b.lat,b.lng))};
  }
  if (primary?.data.length || (primary && exploreCategory !== "nightlife")) return primary;
  // Independent providers with bounded parallel requests keep the total deadline near 10 seconds.
  const [wiki, backup] = await Promise.all([
    (explore ? widerWikipedia : requestWikipedia)(lat, lng, exploreCategory ? [exploreCategory] : categories, radiusKm),
    requestOverpass(lat, lng, categories, PROVIDERS[1], radiusKm, explore, exploreCategory),
  ]);
  if (backup?.data.length) return backup;
  if (wiki?.data.length) return wiki;
  const reference = referenceAttractions(lat, lng, exploreCategory ? [exploreCategory] : categories, radiusKm);
  if (reference) return reference;
  if (backup || wiki) return (backup ?? wiki)!;
  throw new Error("The attraction search service is temporarily busy or unavailable. Please try again.");
}

/** Nearby named places from independent providers; reference data is never marked live. */
export async function findNearbyAttractions(
  lat: number,
  lng: number,
  categories: AttractionCategory[] = [],
  radiusKm = RADIUS_KM, explore = false, exploreCategory?: ExploreCategory,
): Promise<Sourced<Attraction[]>> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new Error("A valid latitude and longitude are required.");
  }
  if (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 81) throw new Error("Invalid radius");
  const sorted = [...new Set(categories)].sort();
  const key = `${lat},${lng}:${sorted.join(",")}:${radiusKm}:${explore}:${exploreCategory ?? "all"}`;
  const existing = cache.get(key);
  if (existing && existing.expires > Date.now()) return existing.result;
  const inflight = pending.get(key);
  if (inflight) return inflight;
  const promise = requestAttractions(lat, lng, sorted, radiusKm, explore, exploreCategory);
  pending.set(key, promise);
  try {
    const result = await promise;
    // Do not cache a reference fallback; the retry action should really retry live providers.
    if (result.source === "live" && !result.provider.startsWith("Wikipedia")) {
      if (cache.size >= 100) cache.delete(cache.keys().next().value!);
      cache.set(key, { expires: Date.now() + CACHE_TTL, result });
    }
    return result;
  } finally {
    pending.delete(key);
  }
}
