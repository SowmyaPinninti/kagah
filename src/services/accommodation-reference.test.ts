// @vitest-environment node
import {afterEach,expect,it,vi} from "vitest";
import {matchStayReference,mergeAccommodation,stayReferences} from "./accommodation-reference";
import {referencePhoto} from "./place-photos";
import {discoverTripPlaces,type DiscoveryPlace} from "./trip-discovery";
import {classifyStay} from "./accommodation";
afterEach(()=>vi.unstubAllGlobals());
it("checks identity and location before enriching a hotel lead",()=>{
 const r=stayReferences[0]!;
 expect(matchStayReference("Holiday Inn Express",r.lat,r.lng,r.address)?.id).toBe(r.id);
 expect(matchStayReference("Holiday Inn Express",r.lat,r.lng,"SK4 1BS")).toBeUndefined();
 expect(matchStayReference("Holiday Inn Express",r.lat+0.02,r.lng)).toBeUndefined();
 expect(matchStayReference("Holiday Inn Express Restaurant",r.lat,r.lng,r.address)).toBeUndefined();
});
it("combines map and register without duplicating known property, preserves unknown lead and checks radius",()=>{
 const r=stayReferences[0]!;
 const lead:DiscoveryPlace={id:"fsa-123",name:"Holiday Inn Express",lat:r.lat,lng:r.lng,distance:0,kind:"Registered hotel",provider:"fsa",sourceUrl:"https://ratings.food.gov.uk/business/123",address:r.address,amenities:[]};
 const data=mergeAccommodation([{...lead,id:"osm-123",provider:"osm",amenities:["Free parking"]}],[lead,{...lead,id:"fsa-2",name:"Unverified guest stay"}],r.lat,r.lng,1);
 const hotel=data.filter(p=>p.referenceId===r.id);
 expect(hotel).toHaveLength(1);
 expect(hotel[0]?.amenities).toContain("Breakfast included");
 expect(hotel[0]?.amenities).not.toContain("Free parking");
 expect(hotel[0]?.detailsUrl).toContain("ihg.com");
 expect(data.find(p=>p.name==="Unverified guest stay")?.stayCategories).toBeUndefined();
 expect(data.every(p=>p.distance<=1)).toBe(true);
});
it("provides a source-checked hostel/dormitory fallback even when all live providers fail",async()=>{
 vi.stubGlobal("fetch",vi.fn(async()=>new Response("",{status:503})));
 const data=await discoverTripPlaces(53.4756,-2.2573,"stays",5);
 expect(data.liveAvailable).toBe(false);
 const hostel=data.data.find(p=>p.name==="YHA Manchester");
 expect(hostel?.provider).toBe("reference");
 expect(hostel?.stayCategories).toEqual(["hostel","dormitory","private-room"]);
 expect(hostel?.detailsUrl).toContain("hihostels.com");
});
it("keeps both successful live providers and avoids guessing amenities from negative or missing tags",async()=>{
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>new Response(JSON.stringify(new URL(url).hostname==="api.ratings.food.gov.uk"?{establishments:[{FHRSID:1,BusinessName:"Registered stay",BusinessTypeID:7842,PostCode:"OX1 1AA",geocode:{latitude:"51.75",longitude:"-1.25"}}]}:{elements:[{type:"node",id:1,lat:51.75,lon:-1.25,tags:{name:"Mapped stay",tourism:"hostel"}}]}))));
 const result=await discoverTripPlaces(51.75,-1.25,"stays",5);
 expect(result.provider).toBe("mixed");
 expect(result.data.map(p=>p.name)).toEqual(["Mapped stay","Registered stay"]);
 expect(classifyStay({tourism:"hostel",breakfast:"no",parking:"no",kitchen:"yes"})?.amenities).toEqual(["Self-catering kitchen"]);
});
it("uses only reviewed property photo files with attribution, dates, and property source",()=>{
 const photos=stayReferences.filter(r=>r.photo);
 expect(photos).toHaveLength(4);
 for(const r of photos){
   const p=referencePhoto(r.id);
   expect(p?.url).toBe("/accommodation/"+r.id+".jpg");
   expect(p?.fallbackUrl).toContain("https://thumb.wikimedia.org/");
   expect(p?.source).toContain("https://commons.wikimedia.org/wiki/File:");
   expect(p?.licenseUrl).toContain("https://creativecommons.org/");
   expect(p?.caption).toContain("archival");
   expect(p?.verificationUrl).toBe(r.url);
 }
 expect(referencePhoto("unrelated-hotel")).toBeUndefined();
});
