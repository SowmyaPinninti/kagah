import { distanceKm } from "./attraction-reference";
import type { DiscoveryPlace } from "./trip-discovery";
const HOTEL_TYPE=7842; // Verified via FSA v2 BusinessTypes: Hotel/bed & breakfast/guest house.
type Establishment={FHRSID?:number;BusinessName?:string;BusinessTypeID?:number;AddressLine1?:string;AddressLine2?:string;AddressLine3?:string;AddressLine4?:string;PostCode?:string;geocode?:{latitude?:string|number|null;longitude?:string|number|null}};
const coord=(x:unknown)=>typeof x==="number"||(typeof x==="string"&&x.trim())?Number(x):NaN;
export async function discoverRegisteredStays(lat:number,lng:number,radiusKm:number):Promise<DiscoveryPlace[]|null>{
  const params=new URLSearchParams({latitude:String(lat),longitude:String(lng),maxDistanceLimit:String(radiusKm/1.609344),businessTypeId:String(HOTEL_TYPE),sortOptionKey:"distance",pageNumber:"1",pageSize:"100"});
  try {
    const response=await fetch("https://api.ratings.food.gov.uk/Establishments?"+params,{headers:{"x-api-version":"2",Accept:"application/json"},signal:AbortSignal.timeout(10000)});
    if(!response.ok)return null;
    const payload=await response.json() as {establishments?:Establishment[]};
    if(!Array.isArray(payload.establishments))return null;
    const places:DiscoveryPlace[]=[];
    for(const e of payload.establishments){
      if(!e||e.BusinessTypeID!==HOTEL_TYPE||!Number.isSafeInteger(e.FHRSID)||typeof e.BusinessName!=="string"||!e.BusinessName.trim()||typeof e.PostCode!=="string"||!e.PostCode.trim())continue;
      const pLat=coord(e.geocode?.latitude),pLng=coord(e.geocode?.longitude);
      if(!Number.isFinite(pLat)||!Number.isFinite(pLng)||Math.abs(pLat)>90||Math.abs(pLng)>180)continue;
      const distance=distanceKm(lat,lng,pLat,pLng);if(distance>radiusKm)continue;
      const address=[e.AddressLine1,e.AddressLine2,e.AddressLine3,e.AddressLine4,e.PostCode].filter(s=>typeof s==="string"&&s.trim()).join(", ");
      places.push({id:"fsa-stay-"+e.FHRSID,name:e.BusinessName.trim(),kind:"Registered hotel / B&B / guest house",lat:pLat,lng:pLng,distance,sourceUrl:"https://ratings.food.gov.uk/business/"+e.FHRSID,provider:"fsa",address,stayCategories:[],amenities:[]});
    }
    return [...new Map(places.map(p=>[p.id,p])).values()].sort((a,b)=>a.distance-b.distance).slice(0,100);
  }catch{return null;}
}
