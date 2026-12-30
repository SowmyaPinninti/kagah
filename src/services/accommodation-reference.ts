import { distanceKm } from "./attraction-reference";
import type { DiscoveryPlace } from "./trip-discovery";
import type { StayCategory } from "./accommodation";

// Public property pages / tourism authority. Coordinates from register or verified
// photographed location; approximate locations are explicitly labelled.
type StayReference = {
  id:string; name:string; aliases:string[]; postcode:string; address:string; lat:number; lng:number;
  kind:string; categories:StayCategory[]; amenities:string[]; url:string; approximate?:boolean;
  photo?:{file:string;author:string;licenseVersion:string;year:number;thumb:string};
};
const ihg="https://www.ihg.com/holidayinnexpress/hotels/gb/en/stockport/xvasr/hoteldetail";
export const stayReferences:StayReference[]=[
 {id:"stay-ref-stockport-ihg",name:"Holiday Inn Express Stockport",aliases:["Holiday Inn Express","Holiday Inn Express Stockport"],postcode:"SK3 9JD",address:"11 Station Road, Stockport, SK3 9JD",lat:53.4064262,lng:-2.1620702,kind:"Hotel",categories:["hotel","restaurant-rooms"],amenities:["Free Wi-Fi","Breakfast included","On-site restaurant","On-site bar"],url:ihg+"/dining",photo:{file:"Holiday Inn Express, Stockport - geograph.org.uk - 5763336.jpg",author:"Chris Morgan",licenseVersion:"2.0",year:2018,thumb:"https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b6/Holiday_Inn_Express%2C_Stockport_-_geograph.org.uk_-_5763336.jpg/960px-Holiday_Inn_Express%2C_Stockport_-_geograph.org.uk_-_5763336.jpg"}},
 {id:"stay-ref-stockport-travelodge",name:"Travelodge Stockport",aliases:["Travelodge","Travelodge Stockport"],postcode:"SK4 1BS",address:"Regent House, Heaton Lane, Stockport, SK4 1BS",lat:53.409525,lng:-2.164126,kind:"Hotel",categories:["hotel"],amenities:["Wi-Fi","En-suite rooms","Paid parking nearby"],url:"https://www.travelodge.co.uk/hotels/611/Stockport-hotel"},
 {id:"stay-ref-york-guy-fawkes",name:"Guy Fawkes Inn",aliases:["Guy Fawkes Inn","The Guy Fawkes Inn"],postcode:"YO1 7HP",address:"25 High Petergate, York, YO1 7HP",lat:53.961599,lng:-1.082983,kind:"Traditional inn",categories:["inn","pub-rooms","restaurant-rooms","hotel"],amenities:["On-site restaurant","On-site bar","En-suite rooms"],url:"https://www.guyfawkesinnyork.com/rooms/",photo:{file:"Guy Fawkes Inn York.jpg",author:"Malcolmxl5",licenseVersion:"4.0",year:2023,thumb:"https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/Guy_Fawkes_Inn_York.jpg/960px-Guy_Fawkes_Inn_York.jpg"}},
 {id:"stay-ref-york-yha",name:"YHA York",aliases:["YHA York","York Youth Hostel","YHA York Hostel"],postcode:"YO30 6LP",address:"42 Water End, Clifton, York, YO30 6LP",lat:53.968869,lng:-1.103081,approximate:true,kind:"Hostel",categories:["hostel","dormitory"],amenities:["Free Wi-Fi in communal areas","Self-catering kitchen","Parking","On-site restaurant","On-site bar","Breakfast available","Luggage storage"],url:"https://visityork.org/business-directory/yha-york",photo:{file:"YHA York.jpg",author:"Crimson Caribou",licenseVersion:"4.0",year:2024,thumb:"https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/YHA_York.jpg/960px-YHA_York.jpg"}},
 {id:"stay-ref-manchester-yha",name:"YHA Manchester",aliases:["YHA Manchester","YHA Manchester Hostel","Manchester Youth Hostel"],postcode:"M3 4NB",address:"Potato Wharf, Castlefield, Manchester, M3 4NB",lat:53.475618,lng:-2.257352,kind:"Hostel",categories:["hostel","dormitory","private-room"],amenities:["En-suite rooms"],url:"https://www.hihostels.com/hostels/yha-manchester",photo:{file:"Manchester Youth Hostel - geograph.org.uk - 5484433.jpg",author:"James Emmans",licenseVersion:"2.0",year:2017,thumb:"https://thumb.wikimedia.org/wikipedia/commons/thumb/3/34/Manchester_Youth_Hostel_-_geograph.org.uk_-_5484433.jpg/960px-Manchester_Youth_Hostel_-_geograph.org.uk_-_5484433.jpg"}},
];
const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
export function matchStayReference(name:string,lat:number,lng:number,address?:string) {
  return stayReferences.find(r=>r.aliases.some(a=>norm(a)===norm(name))&&distanceKm(lat,lng,r.lat,r.lng)<=0.15&&(!address?.match(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i)||norm(address).includes(norm(r.postcode))));
}
function fromReference(r:StayReference,lat:number,lng:number):DiscoveryPlace {
  return {id:r.id,name:r.name,kind:r.kind,lat:r.lat,lng:r.lng,distance:distanceKm(lat,lng,r.lat,r.lng),sourceUrl:r.url,detailsUrl:r.url,provider:"reference",address:r.address,stayCategories:r.categories,amenities:r.amenities,approximateLocation:!!r.approximate,referenceId:r.id};
}
export function mergeAccommodation(mapped:DiscoveryPlace[],registered:DiscoveryPlace[],lat:number,lng:number,radiusKm:number):DiscoveryPlace[] {
  const places:DiscoveryPlace[]=[];
  for(const p of [...mapped,...registered]) {
    const r=matchStayReference(p.name,p.lat,p.lng,p.address);
    // Do not blend unverified map/register amenities into property-published claims.
    const item=r?{...p,...fromReference(r,lat,lng),id:r.id,sourceUrl:p.sourceUrl,provider:p.provider??"reference",approximateLocation:!!r.approximate}:p;
    if(item.distance>radiusKm)continue;
    if(places.some(q=>q.id===item.id||(norm(q.name)===norm(item.name)&&distanceKm(q.lat,q.lng,item.lat,item.lng)<=0.1)))continue;
    places.push(item);
  }
  for(const r of stayReferences){
    const p=fromReference(r,lat,lng);
    if(p.distance<=radiusKm&&!places.some(q=>q.id===p.id))places.push(p);
  }
  // Filter across the combined results before applying UI pagination.
  return places.sort((a,b)=>a.distance-b.distance);
}
