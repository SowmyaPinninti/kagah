import { distanceKm } from "./attraction-reference";
export type DiscoveryKind = "stays" | "shopping" | "events";
export interface DiscoveryPlace { id: string; name: string; kind: string; lat: number; lng: number; distance: number; sourceUrl: string; openingHours?: string }
const selectors: Record<DiscoveryKind,string> = {
  stays: '["tourism"~"^(hotel|hostel|guest_house|motel|apartment|camp_site)$"]',
  shopping: '["shop"~"^(mall|department_store|clothes|gift|souvenir|books|supermarket|marketplace)$"]',
  events: '["leisure"~"^(stadium|sports_centre)$"];nwr["amenity"~"^(theatre|arts_centre|music_venue|cinema)$"]'
};
export async function discoverTripPlaces(lat:number,lng:number,kind:DiscoveryKind) {
  const query = '[out:json][timeout:4][bbox:' + [Math.max(-90,lat-.05),Math.max(-180,lng-.08),Math.min(90,lat+.05),Math.min(180,lng+.08)].join(",") + '];(nwr'+selectors[kind]+');out center qt 250;';
  for (const endpoint of ["https://overpass-api.de/api/interpreter","https://overpass.private.coffee/api/interpreter"]) {
    try {
      const response = await fetch(endpoint+"?"+new URLSearchParams({data:query}),{signal:AbortSignal.timeout(5000)});
      if (!response.ok) continue;
      const body = await response.json() as {remark?:string; elements?:Array<{type:string;id:number;lat?:number;lon?:number;center?:{lat:number;lon:number};tags?:Record<string,string>}>};
      if (body.remark || !Array.isArray(body.elements)) continue;
      const places:DiscoveryPlace[] = [];
      for(const el of body.elements) {
        const t=el.tags??{}, p=el.center??{lat:el.lat,lon:el.lon};
        if (!t.name || !["node","way","relation"].includes(el.type) || !Number.isSafeInteger(el.id) || typeof p.lat!=="number" || typeof p.lon!=="number" || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) continue;
        const distance=distanceKm(lat,lng,p.lat,p.lon);
        if(distance>5) continue;
        places.push({id:"osm-"+el.type+"-"+el.id,name:t.name,kind:(t.tourism??t.shop??t.sport??t.leisure??t.amenity??kind).replace(/_/g," "),lat:p.lat,lng:p.lon,distance,...(t.opening_hours ? {openingHours:t.opening_hours} : {}),sourceUrl:"https://www.openstreetmap.org/"+el.type+"/"+el.id});
      }
      return {liveAvailable:true, data:places.sort((a,b)=>a.distance-b.distance).slice(0,24)};
    } catch { /* try alternate endpoint */ }
  }
  return {liveAvailable:false,data:[] as DiscoveryPlace[]};
}
