import { classifyStay, stayTourismTypes, STAY_RADII_KM, type StayCategory } from "./accommodation";
import { mergeAccommodation } from "./accommodation-reference";
import { discoverRegisteredStays } from "./accommodation-register";
import { distanceKm } from "./attraction-reference";
export type DiscoveryKind = "stays" | "shopping" | "events";
export interface DiscoveryPlace { id: string; name: string; kind: string; lat: number; lng: number; distance: number; sourceUrl: string; openingHours?: string; provider?:"osm"|"fsa"|"reference"; detailsUrl?:string; referenceId?:string; approximateLocation?:boolean; address?:string; stayCategories?:StayCategory[]; amenities?:string[] }
const selectors: Record<DiscoveryKind,string[]> = {
  stays: ['["tourism"~"^('+stayTourismTypes.join("|")+')$"]'],
  shopping: ['["shop"~"^(mall|department_store|clothes|gift|souvenir|books|supermarket|convenience|marketplace)$"]', '["amenity"="marketplace"]'],
  events: ['["leisure"~"^(stadium|sports_centre)$"]', '["amenity"~"^(theatre|arts_centre|music_venue|cinema)$"]']
};
type Result = {liveAvailable:boolean;data:DiscoveryPlace[];cached?:boolean; provider?: "osm" | "fsa" | "mixed"};
const cache = new Map<string,{at:number;result:Result}>();
const pending = new Map<string,Promise<Result>>();
async function search(lat:number,lng:number,kind:DiscoveryKind,radiusKm:number):Promise<Result> {
  const around=`(around:${radiusKm*1000},${lat},${lng})`;
  const query = '[out:json][timeout:8];('+selectors[kind].map(selector=>"nwr"+around+selector+'["name"];').join("")+');out center qt 500;';
  let validEmpty=false;
  for (const endpoint of ["https://overpass-api.de/api/interpreter","https://overpass.private.coffee/api/interpreter"]) {
    try {
      const response = await fetch(endpoint+"?"+new URLSearchParams({data:query}),{signal:AbortSignal.timeout(10000)});
      if (!response.ok) continue;
      const body = await response.json() as {remark?:string; elements?:Array<{type:string;id:number;lat?:number;lon?:number;center?:{lat:number;lon:number};tags?:Record<string,string>}>};
      if (body.remark || !Array.isArray(body.elements)) continue;
      const places:DiscoveryPlace[] = [];
      for(const el of body.elements) {
        const t=el.tags??{}, p=el.center??{lat:el.lat,lon:el.lon};
        if (!t["name"] || !["node","way","relation"].includes(el.type) || !Number.isSafeInteger(el.id) || typeof p.lat!=="number" || typeof p.lon!=="number" || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) continue;
        const stay=kind==="stays"?classifyStay(t):null;
        if(kind==="stays"&&!stay)continue;
        const distance=distanceKm(lat,lng,p.lat,p.lon);
        if(distance>radiusKm) continue;
        places.push({id:"osm-"+el.type+"-"+el.id,name:t["name"],kind:(t["tourism"]??t["shop"]??t["sport"]??t["leisure"]??t["amenity"]??kind).replace(/_/g," "),lat:p.lat,lng:p.lon,distance,...(stay?{stayCategories:stay.categories,amenities:stay.amenities,address:[t["addr:housenumber"],t["addr:street"],t["addr:city"],t["addr:postcode"]].filter(Boolean).join(" "),provider:"osm" as const}:{}),...(t["opening_hours"] ? {openingHours:t["opening_hours"]} : {}),sourceUrl:"https://www.openstreetmap.org/"+el.type+"/"+el.id});
      }
      if (!places.length) {validEmpty=true;continue;}
      return {liveAvailable:true, data:[...new Map(places.map(p=>[p.id,p])).values()].sort((a,b)=>a.distance-b.distance).slice(0,kind==="stays"?100:24)};
    } catch { /* try alternate endpoint */ }
  }
  return {liveAvailable:validEmpty,data:[]};
}

export async function discoverTripPlaces(lat:number,lng:number,kind:DiscoveryKind,radiusKm=5):Promise<Result> {
  if (!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180||!(kind==="stays"?[2,5,10,20,...STAY_RADII_KM]:[2,5,10,20]).includes(radiusKm)) throw new Error("Invalid nearby search");
  const key=`${lat.toFixed(4)},${lng.toFixed(4)}:${kind}:${radiusKm}`;
  const previous=cache.get(key);
  if(previous && Date.now()-previous.at<180000)return previous.result;
  const existing=pending.get(key);if(existing)return existing;
  const task=(async():Promise<Result>=>{
    if(kind!=="stays")return search(lat,lng,kind,radiusKm);
    // Independent register runs alongside map search; the map may offer richer classifications.
    const [mapped,registered]=await Promise.all([search(lat,lng,kind,radiusKm),discoverRegisteredStays(lat,lng,radiusKm)]);
    const data=mergeAccommodation(mapped.data,registered??[],lat,lng,radiusKm);
    return {liveAvailable:mapped.liveAvailable||registered!==null,data,...(mapped.data.length&&registered?.length?{provider:"mixed" as const}:mapped.data.length?{provider:"osm" as const}:registered?.length?{provider:"fsa" as const}:{})};
  })();pending.set(key,task);
  try {
    const result=await task;
    if(result.liveAvailable&&result.data.length){if(cache.size>=100)cache.delete(cache.keys().next().value!);cache.set(key,{at:Date.now(),result});}
    if(!result.liveAvailable&&previous&&Date.now()-previous.at<86400000)return {...previous.result,liveAvailable:false,cached:true};
    return result;
  } finally {pending.delete(key);}
}
