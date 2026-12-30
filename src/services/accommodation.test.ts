// @vitest-environment node
import {describe,it,expect,vi,afterEach} from "vitest";
import {classifyStay,stayDuration,accommodationProviders} from "./accommodation";
import {discoverTripPlaces} from "./trip-discovery";
afterEach(()=>vi.unstubAllGlobals());
describe("Accommodation discovery",()=>{
  it("requires positive lodging tags, including restaurant or pub with rooms",()=>{
    expect(classifyStay({amenity:"restaurant",name:"Hotel sounding restaurant"})).toBeNull();
    expect(classifyStay({amenity:"pub"})).toBeNull();
    expect(classifyStay({building:"dormitory"})).toBeNull();
    expect(classifyStay({tourism:"hotel",amenity:"restaurant",internet_access:"wlan",parking:"yes"})).toEqual({categories:["hotel","restaurant-rooms"],amenities:["Wi-Fi","Parking","On-site restaurant"]});
    expect(classifyStay({tourism:"guest_house",amenity:"pub"})?.categories).toContain("pub-rooms");
    expect(classifyStay({tourism:"hostel",dormitory:"yes"})?.categories).toContain("dormitory");
    expect(classifyStay({tourism:"hostel"})?.categories).not.toContain("dormitory");
  });
  it("derives length from dates and validates the booking handoff",()=>{
    expect(stayDuration("2027-01-01","2027-01-08","daily")).toBe("weekly");
    expect(stayDuration("2027-01-01","2027-01-29","daily")).toBe("monthly");
    expect(stayDuration("2027-01-01","2027-01-03","monthly")).toBe("daily");
    expect(accommodationProviders("York","2027-01-10","2027-01-02","2","weekly","all")).toEqual([]);
    const results=accommodationProviders("York","2027-01-01","2027-01-08","2","all","private-room");
    expect(results[0]?.id).toBe("spareroom");
    expect(results.find(l=>l.id==="openrent")?.note).toContain("weekly price is not weekly availability");
    expect(new URL(results.find(l=>l.id==="booking")!.href).searchParams.get("checkout")).toBe("2027-01-08");
    expect(accommodationProviders("York","","","1","daily","dormitory")[0]?.id).toBe("hostelworld");
    expect(accommodationProviders("SK4 2JU, Stockport","","","1","weekly","private-room").find(x=>x.id==="openrent")?.href).toBe("https://www.openrent.co.uk/properties-to-rent/stockport");
  });
  it("retrieves source-linked registered stays when both map providers fail and excludes ordinary restaurants",async()=>{
    vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
      const u=new URL(url);
      if(u.hostname!=="api.ratings.food.gov.uk")return new Response("",{status:503});
      expect(u.searchParams.get("businessTypeId")).toBe("7842");
      const fixture={FHRSID:1001,BusinessName:"Registered guest stay",BusinessTypeID:7842,PostCode:"SK4 2JU",geocode:{latitude:"53.408",longitude:"-2.175"}};
      return new Response(JSON.stringify({establishments:[fixture,{...fixture,FHRSID:1002,BusinessTypeID:1,BusinessName:"Ordinary restaurant"},{...fixture,FHRSID:1003,geocode:{latitude:"55",longitude:"-2.175"}},{...fixture,FHRSID:1004,geocode:{latitude:"",longitude:""}}]}));
    }));
    const result=await discoverTripPlaces(53.408,-2.175,"stays",5);
    expect(result.provider).toBe("fsa");
    expect(result.liveAvailable).toBe(true);
    expect(result.data.map(p=>p.name)).toContain("Registered guest stay");
    expect(result.data.map(p=>p.name)).not.toContain("Ordinary restaurant");
    const lead=result.data.find(p=>p.name==="Registered guest stay");
    expect(lead?.stayCategories).toEqual([]);
    expect(lead?.sourceUrl).toBe("https://ratings.food.gov.uk/business/1001");
  });
  it("excludes ordinary restaurant responses and classifies mapped restaurant with accommodation",async()=>{
    vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
      if(new URL(url).hostname==="api.ratings.food.gov.uk")return new Response("",{status:503});
      const fixture={type:"node",id:1001,lat:52.0,lon:-1.0,tags:{name:"Restaurant with rooms",amenity:"restaurant",tourism:"hotel"}};
      return new Response(JSON.stringify({elements:[fixture,{...fixture,id:1002,tags:{name:"Restaurant only",amenity:"restaurant"}}]}));
    }));
    const result=await discoverTripPlaces(52,-1,"stays",5);
    expect(result.provider).toBe("osm");
    expect(result.data.map(p=>p.name)).toEqual(["Restaurant with rooms"]);
    expect(result.data[0]?.stayCategories).toContain("restaurant-rooms");
  });
});
