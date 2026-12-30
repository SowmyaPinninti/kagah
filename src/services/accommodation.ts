import { validateAccommodation } from "./budget";
export const STAY_RADII_MILES=[1,3,5,10,20] as const;
export const STAY_RADII_KM=STAY_RADII_MILES.map(m=>m*1.609344);
export type StayCategory = "all"|"hotel"|"hostel"|"dormitory"|"private-room"|"shared-house"|"student"|"apartment"|"guest-house"|"bnb"|"cottage"|"camping"|"pub-rooms"|"restaurant-rooms"|"inn"|"luxury";
export const stayCategories: {id:StayCategory;label:string;search:string}[] = [
  {id:"all",label:"All stays",search:"accommodation"},
  {id:"hotel",label:"Hotels",search:"hotels"},{id:"luxury",label:"Luxury hotels",search:"luxury hotels"},
  {id:"hostel",label:"Hostels",search:"hostels"},{id:"dormitory",label:"Dormitories",search:"hostel dormitory beds"},
  {id:"private-room",label:"Private rooms",search:"short let private rooms"},{id:"shared-house",label:"Shared houses",search:"short let house shares"},
  {id:"student",label:"Student accommodation",search:"short stay student accommodation"},
  {id:"apartment",label:"Serviced apartments",search:"serviced apartments"},
  {id:"guest-house",label:"Guest houses",search:"guest houses"},{id:"bnb",label:"Bed & breakfast",search:"bed and breakfast"},
  {id:"cottage",label:"Holiday cottages",search:"holiday cottages"},{id:"camping",label:"Camping & glamping",search:"camping and glamping"},
  {id:"pub-rooms",label:"Pubs with rooms",search:"pubs with overnight rooms"},{id:"restaurant-rooms",label:"Restaurants with rooms",search:"restaurants with overnight rooms"},
  {id:"inn",label:"Traditional inns",search:"inns with overnight accommodation"}
];
export type StayDuration="all"|"daily"|"weekly"|"monthly";
export function stayDuration(checkin:string,checkout:string,requested:StayDuration):StayDuration {
  if(checkin&&checkout&&!validateAccommodation(checkin,checkout,"1")) {
    const nights=(Date.parse(checkout)-Date.parse(checkin))/86400000;
    return nights<7?"daily":nights<28?"weekly":"monthly";
  }
  return requested;
}
// Only explicit tourism tags establish mapped lodging; a restaurant/pub tag alone never qualifies.
export const stayTourismTypes=["hotel","hostel","guest_house","motel","apartment","chalet","camp_site","caravan_site","alpine_hut","wilderness_hut"];
export function classifyStay(tags:Record<string,string>):{categories:StayCategory[]; amenities:string[]}|null {
  const tourism=tags["tourism"];
  if(!tourism || !stayTourismTypes.includes(tourism))return null;
  const categories:StayCategory[]=[];
  if(tourism==="hotel"||tourism==="motel")categories.push("hotel");
  if(tourism==="hostel")categories.push("hostel");
  if(tourism==="guest_house")categories.push("guest-house");
  if(tourism==="guest_house"&&["bed_and_breakfast","bed and breakfast"].includes(tags["guest_house"]??""))categories.push("bnb");
  if(tourism==="apartment"||(tourism==="hotel"&&["apartment","aparthotel"].includes(tags["hotel"]??"")))categories.push("apartment");
  if(tourism==="chalet")categories.push("cottage");
  if(tourism==="camp_site"||tourism==="caravan_site")categories.push("camping");
  if(tags["amenity"]==="pub"||tags["pub"]==="yes")categories.push("pub-rooms");
  if(tags["amenity"]==="restaurant"||tags["restaurant"]==="yes")categories.push("restaurant-rooms");
  if(tags["accommodation"]==="inn"||tags["hotel"]==="inn"||tags["guest_house"]==="inn")categories.push("inn");
  if(tags["stars"]==="5"&&(tourism==="hotel"||tourism==="motel"))categories.push("luxury");
  if(tourism==="hostel"&&tags["dormitory"]==="yes")categories.push("dormitory");
  const amenities:string[]=[];
  if(tags["internet_access"]==="wlan")amenities.push(tags["internet_access:fee"]==="no"?"Free Wi-Fi":"Wi-Fi");
  if(tags["parking"]==="yes")amenities.push(tags["parking:fee"]==="no"?"Free parking":"Parking");
  if(tags["breakfast"]==="yes")amenities.push("Breakfast available");
  if(tags["kitchen"]==="yes"||tags["self_catering"]==="yes")amenities.push("Self-catering kitchen");
  if(tags["laundry"]==="yes")amenities.push("Laundry");
  if(tags["ensuite"]==="yes")amenities.push("En-suite rooms");
  if(tags["wheelchair"]==="yes")amenities.push("Wheelchair access");
  if(tags["restaurant"]==="yes"||tags["amenity"]==="restaurant")amenities.push("On-site restaurant");
  if(tags["bar"]==="yes"||tags["amenity"]==="pub")amenities.push("On-site bar");
  return {categories,amenities};
}
export type ProviderLink={id:string;label:string;href:string;note:string};
export function accommodationProviders(city:string,checkin:string,checkout:string,guests:string,duration:StayDuration,category:StayCategory):ProviderLink[] {
  if(city.trim().length<2||validateAccommodation(checkin,checkout,guests))return [];
  const actual=stayDuration(checkin,checkout,duration);
  const parts=city.split(",").map(p=>p.trim()).filter(Boolean);
  const area=(/^[A-Z]{1,2}\d/i.test(parts[0]??"")&&parts.length>1?parts[1]:parts[0])??city;
  const booking=new URLSearchParams({ss:city,group_adults:guests});
  const airbnb=new URLSearchParams({adults:guests});
  if(checkin&&checkout){for(const p of [booking,airbnb]){p.set("checkin",checkin);p.set("checkout",checkout);}}
  const links:ProviderLink[]=[
    {id:"booking",label:"Booking.com",href:"https://www.booking.com/searchresults.html?"+booking,note:"Location, guests and dates when entered. Check actual availability."},
    {id:"airbnb",label:"Airbnb",href:"https://www.airbnb.co.uk/s/"+encodeURIComponent(city)+"/homes?"+airbnb,note:"Confirm dates, room type and total price on provider."},
    {id:"hostelworld",label:"Hostelworld",href:"https://www.hostelworld.com/",note:"Search "+city+" and select dorm beds or private rooms."}
  ];
  links.push(
    {id:"spareroom",label:"SpareRoom",href:"https://www.spareroom.co.uk/search/",note:"Search "+city+"; select Short term lets and your minimum/maximum stay. Only contact listings explicitly accepting your "+(actual==="all"?"required":actual)+" stay."},
    {id:"openrent",label:"OpenRent",href:"https://www.openrent.co.uk/properties-to-rent/"+encodeURIComponent(area.toLowerCase().replace(/\s+/g,"-")),note:actual==="daily"||actual==="weekly"?"Exception-only short stays: check minimum tenancy and confirm your exact dates with landlord; weekly price is not weekly availability.": "Check minimum tenancy, deposit and dates with landlord."}
  );
  if(category==="dormitory"||category==="hostel")return links.sort((a,b)=>Number(b.id==="hostelworld")-Number(a.id==="hostelworld"));
  if(["private-room","shared-house","student"].includes(category)||actual==="monthly")return links.sort((a,b)=>Number(["spareroom","openrent"].includes(b.id))-Number(["spareroom","openrent"].includes(a.id)));
  return links;
}
