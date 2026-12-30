// @vitest-environment node
import {afterEach,expect,it,vi} from "vitest";
import {discoverTripPlaces} from "./trip-discovery";
afterEach(()=>vi.unstubAllGlobals());
it("tries alternate provider after empty response, includes marketplace, deduplicates, and filters distance",async()=>{
  const fetcher=vi.fn(async(url:string)=>{
    const u=new URL(url);
    expect(u.searchParams.get("data")).toContain('["amenity"="marketplace"]');
    expect(u.searchParams.get("data")).toContain("around:5000");
    const market={type:"node",id:1,lat:53.4,lon:-2.2,tags:{name:"Market",amenity:"marketplace"}};
    return new Response(JSON.stringify({elements:u.hostname==="overpass-api.de"?[]:[market,market,{...market,id:2,lat:54}]}));
  });
  vi.stubGlobal("fetch",fetcher);
  const result=await discoverTripPlaces(53.4,-2.2,"shopping");
  expect(result.data.map(p=>p.name)).toEqual(["Market"]);
  expect(fetcher).toHaveBeenCalledTimes(2);
  await discoverTripPlaces(53.4,-2.2,"shopping");
  expect(fetcher).toHaveBeenCalledTimes(2);
});
it("distinguishes an outage from valid empty results",async()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>new Response("",{status:503})));
  expect(await discoverTripPlaces(53.5,-2.3,"stays")).toEqual({liveAvailable:false,data:[]});
  vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify({elements:[]}))));
  expect(await discoverTripPlaces(53.5,-2.3,"stays")).toEqual({liveAvailable:true,data:[]});
});
