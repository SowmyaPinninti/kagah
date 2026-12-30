// @vitest-environment node
import assert from "node:assert/strict";
import { afterEach, describe, it } from "vitest";
import { discoverFood, classifyFood } from "./food-discovery";
import { lookupLocation } from "./location";
import { foodReferences, verifiedCuisine } from "./food-reference";
import { mapsDirections, mapsSearch } from "./maps-links";
import { findPlacePhoto, referencePhoto, dishPhoto, nearbyReferencePhoto } from "./place-photos";

const original = globalThis.fetch;
afterEach(()=>{globalThis.fetch=original;});
const json = (value: unknown, status=200)=>new Response(JSON.stringify(value),{status});
describe("Food discovery and recommendation actions",()=>{
  it("filters cuisines and desserts, with sourced review references and menu examples",()=>{
    const indian=foodReferences(52.708,-2.754,"indian");
    assert.deepEqual(indian.map(p=>p.name),["Avatar Dining","The Masala"]);
    assert.ok(indian.every(p=>p.review?.url && p.priceGBP));
    const sweets=foodReferences(52.708,-2.754,"dessert");
    assert.ok(sweets.some(p=>p.name==="Gelatistry"));
    assert.ok(sweets.some(p=>p.name==="Simply Sweet"));
    assert.equal(foodReferences(54,-5,"all").length,0);
    assert.equal(classifyFood({cuisine:"indian;nepalese"}),"indian");
    assert.equal(classifyFood({amenity:"ice_cream"}),"gelato");
  });
  it("uses reference food results during provider outage without inventing prices or reviews",async()=>{
    globalThis.fetch=async()=>json({},503);
    const r=await discoverFood(52.708,-2.754,"gelato");
    assert.equal(r.liveAvailable,false);
    assert.equal(r.data[0]?.name,"Gelatistry");
    assert.equal(r.data[0]?.priceGBP,9.75);
    assert.match(r.data[0]?.priceNote ?? "", /not a scoop price/);
  });
  it("filters a live OSM response to valid nearby named venues",async()=>{
    globalThis.fetch=async()=>json({elements:[
      {type:"node",id:1,lat:53.48,lon:-2.24,tags:{name:"Indian restaurant",cuisine:"indian"}},
      {type:"node",id:2,lat:53.48,lon:-2.24,tags:{name:"Pub",amenity:"pub"}},
      {type:"node",id:3,lat:54,lon:-2.24,tags:{name:"Far Indian",cuisine:"indian"}},
    ]});
    const r=await discoverFood(53.48,-2.24,"indian");
    assert.equal(r.liveAvailable,true);
    assert.deepEqual(r.data.map(p=>p.name),["Indian restaurant"]);
    assert.equal(r.data[0]?.source,"live");
    assert.equal(r.data[0]?.review,undefined);
  });
  it("recovers Stockport postcode search when both map endpoints time out", async () => {
    const calls: string[] = [];
    globalThis.fetch = async (url, init) => {
      const u = new URL(String(url)); calls.push(u.hostname);
      if (u.hostname === "api.postcodes.io") return json({ result: {postcode:"SK4 2JU",latitude:53.408017,longitude:-2.175401,admin_district:"Stockport",country:"England"} });
      if (u.hostname === "api.ratings.food.gov.uk") {
        assert.equal(new Headers(init?.headers).get("x-api-version"), "2");
        assert.equal(u.searchParams.get("businessTypeId"), "1");
        assert.equal(u.searchParams.get("maxDistanceLimit"), "5");
        return json({ establishments: [
          { FHRSID: 9001, BusinessName: "Fixture cafe", BusinessTypeID: 1, AddressLine1:"Fixture Street", PostCode:"SK4 2JU", geocode:{latitude:"53.410",longitude:"-2.1754"} },
          { FHRSID: 9002, BusinessName: "Far away", BusinessTypeID: 1, PostCode:"SK4 2JU", geocode:{latitude:"55",longitude:"-2"} },
          { FHRSID: 9003, BusinessName: "Unknown location", BusinessTypeID: 1, PostCode:"SK4 2JU", geocode:{latitude:"",longitude:""} },
          { FHRSID: 9004, BusinessName: "Supermarket", BusinessTypeID: 7840, PostCode:"SK4 2JU", geocode:{latitude:"53.410",longitude:"-2.1754"} },
        ] });
      }
      return json({}, 504);
    };
    const location = (await lookupLocation("SK4 2JU")).data!;
    assert.equal(location.label, "SK4 2JU, Stockport");
    const r = await discoverFood(location.lat, location.lng, "all", 5);
    assert.equal(r.provider, "fsa");
    assert.equal(r.liveAvailable, true);
    assert.equal(r.limited, true);
    assert.deepEqual(r.data.map(p=>p.name), ["Fixture cafe", "Royal Nawaab Pyramid"]);
    assert.equal(r.data[0]?.category, "unclassified");
    assert.equal(r.data[0]?.review, undefined);
    assert.equal(r.data[0]?.sourceUrl, "https://ratings.food.gov.uk/business/9001");
    assert.ok(calls.includes("overpass-api.de") && calls.includes("overpass.private.coffee"));
  });
  it("retries empty responses and includes cafes with unknown cuisine without inventing categories", async () => {
    let calls = 0;
    globalThis.fetch = async url => {
      calls++;
      const u = new URL(String(url));
      if (u.hostname === "api.ratings.food.gov.uk") return json({establishments:[]});
      assert.match(u.searchParams.get("data") ?? "", /around:1609,/);
      assert.match(u.searchParams.get("data") ?? "", /cafe\|fast_food/);
      return json({elements: u.hostname === "overpass-api.de" ? [] : [
        {type:"node",id:71,lat:53.401,lon:-2.23,tags:{name:"Fixture cafe",amenity:"cafe"}},
        {type:"node",id:72,lat:53.42,lon:-2.23,tags:{name:"Out of radius",amenity:"restaurant"}},
      ]});
    };
    const r = await discoverFood(53.4,-2.23,"all",1);
    assert.equal(r.provider,"osm");
    assert.equal(r.data.length,1);
    assert.equal(r.data[0]?.category,"unclassified");
    const before = calls;
    await discoverFood(53.4,-2.23,"all",1);
    assert.equal(calls, before);
  });
  it("does not cache an empty search and never sends cuisine-specific searches to the register", async () => {
    let calls = 0;
    globalThis.fetch = async url => {
      calls++;
      assert.notEqual(new URL(String(url)).hostname,"api.ratings.food.gov.uk");
      return json({elements:[]});
    };
    const empty = await discoverFood(53.405,-2.30,"indian",3);
    assert.equal(empty.data.length,0);
    assert.equal(empty.liveAvailable,true);
    const before = calls;
    await discoverFood(53.405,-2.30,"indian",3);
    assert.ok(calls > before);
    await assert.rejects(discoverFood(53.405,-2.19,"all",100), /radius/);
  });
  it("distinguishes provider outages from valid empty search responses", async () => {
    globalThis.fetch = async () => json({},503);
    const failed = await discoverFood(53.41,-2.30,"all",3);
    assert.equal(failed.liveAvailable,false);
    assert.equal(failed.provider,"none");
    assert.equal(failed.data.length,0);
    globalThis.fetch = async url => new URL(String(url)).hostname === "api.ratings.food.gov.uk" ? json({establishments:[]}) : json({elements:[]});
    const empty = await discoverFood(53.41,-2.30,"all",3);
    assert.equal(empty.liveAvailable,true);
    assert.equal(empty.limited,false);
    assert.equal(empty.data.length,0);
  });
  it("only enriches a register record that matches venue identity and geography",()=>{
    const fixture={id:"fsa-test",name:"Royal Nawaab Pyramid",category:"unclassified" as const,source:"live" as const,provider:"fsa" as const,address:"Stockport",cuisine:"Unknown",sourceUrl:"https://ratings.food.gov.uk/business/1",lat:53.40806,lng:-2.17543};
    assert.equal(verifiedCuisine(fixture).category,"indian");
    assert.equal(verifiedCuisine(fixture).cuisineSourceUrl,"https://royalnawaab.com/pyramid/");
    assert.equal(verifiedCuisine({...fixture,lat:51.5,lng:-0.1}).category,"unclassified");
    assert.equal(verifiedCuisine({...fixture,name:"Unknown restaurant"}).category,"unclassified");
  });
  it("keeps the officially sourced Stockport restaurant in the Indian filter when both maps fail", async () => {
    globalThis.fetch = async () => json({},503);
    const r = await discoverFood(53.40806,-2.17543,"indian",1);
    assert.equal(r.liveAvailable,false);
    assert.equal(r.data[0]?.name,"Royal Nawaab Pyramid");
    assert.equal(r.data[0]?.source,"reference");
    assert.equal(r.data[0]?.sourceUrl,"https://royalnawaab.com/pyramid/");
    assert.equal(foodReferences(51.5,-0.1,"indian",1).some(p=>p.name==="Royal Nawaab Pyramid"),false);
  });
  it("reuses recent mapped cuisine metadata without classifying unknown venues", async () => {
    globalThis.fetch=async()=>json({elements:[
      {type:"node",id:901,lat:53.7,lon:-2.2,tags:{name:"Tagged kitchen",cuisine:"indian"}},
      {type:"node",id:902,lat:53.7,lon:-2.2,tags:{name:"Indian sounding name",amenity:"restaurant"}},
    ]});
    await discoverFood(53.7,-2.2,"all",1);
    globalThis.fetch=async()=>json({},503);
    const r=await discoverFood(53.7,-2.2,"indian",1);
    assert.equal(r.cached,true);
    assert.equal(r.liveAvailable,false);
    assert.deepEqual(r.data.map(p=>p.name),["Tagged kitchen"]);
  });
  it("creates encoded Google Maps links and does not send a starting location",()=>{
    const d=new URL(mapsDirections("52.71,-2.75"));
    assert.equal(d.searchParams.get("api"),"1");
    assert.equal(d.searchParams.get("destination"),"52.71,-2.75");
    assert.equal(d.searchParams.get("origin"),null);
    assert.equal(new URL(mapsSearch("Fish & chips, London")).searchParams.get("query"),"Fish & chips, London");
  });
  it("links reference photos to source and licence, matches name and distance",()=>{
    assert.ok(referencePhoto("ref-shrewsbury-castle")?.licenseUrl);
    assert.ok(dishPhoto("Gelato")?.source.includes("commons.wikimedia.org"));
    assert.ok(nearbyReferencePhoto("Shrewsbury Castle",52.71111,-2.74944));
    assert.equal(nearbyReferencePhoto("Shrewsbury Castle",53,-2),undefined);
    assert.equal(referencePhoto("toString"),undefined);
  });
  it("rejects unrelated article matches and accepts attributed Commons photographs",async()=>{
    let calls=0;
    globalThis.fetch=async()=>{calls++;return json({query:{pages:[{coordinates:[{lat:0,lon:0}],pageimage:"wrong.jpg"}]}});};
    assert.equal(await findPlacePhoto({title:"Another castle",lat:52.71,lng:-2.75}),null);
    assert.equal(calls,3);
    await findPlacePhoto({title:"Another castle",lat:52.71,lng:-2.75});
    assert.equal(calls,3, "negative cache avoids repeatedly asking providers");
    globalThis.fetch=async url=>String(url).includes("en.wikipedia.org") ?
      json({query:{pages:[{coordinates:[{lat:52.71,lon:-2.75}],pageimage:"right.jpg"}]}}) :
      json({query:{pages:[{imageinfo:[{thumburl:"https://upload.wikimedia.org/right.jpg",descriptionurl:"https://commons.wikimedia.org/wiki/File:right.jpg",extmetadata:{Artist:{value:"Photographer"},LicenseShortName:{value:"CC BY-SA 4.0"},LicenseUrl:{value:"https://creativecommons.org/licenses/by-sa/4.0/"}}}]}]}});
    assert.equal((await findPlacePhoto({title:"Right castle",lat:52.71,lng:-2.75}))?.author,"Photographer");
  });
  it("uses a verified building alias and accepts the current Wikimedia thumbnail hostname",async()=>{
    const info={thumburl:"https://thumb.wikimedia.org/stockport.jpg",descriptionurl:"https://commons.wikimedia.org/wiki/File:Stockport.jpg",mime:"image/jpeg",extmetadata:{Artist:{value:"Smith &amp; Brown"},LicenseShortName:{value:"CC BY 2.0"},LicenseUrl:{value:"https://creativecommons.org/licenses/by/2.0"},DateTimeOriginal:{value:"2014-11-16"}}};
    const requested:string[]=[];
    globalThis.fetch=async url=>{
      const q=new URL(String(url));requested.push(q.searchParams.get("titles")??"search");
      if(q.hostname==="commons.wikimedia.org") return json({query:{pages:[{imageinfo:[info]}]}});
      return json({query:{pages:q.searchParams.get("titles")==="Stockport Pyramid"?[{title:"Stockport Pyramid",pageimage:"Stockport.jpg",coordinates:[{lat:53.408,lon:-2.1754}]}]:[]}});
    };
    const photo=await findPlacePhoto({title:"Royal Nawaab Pyramid",lat:53.40806,lng:-2.17543});
    assert.equal(photo?.url,info.thumburl);
    assert.equal(photo?.author,"Smith & Brown");
    assert.match(photo?.caption??"",/archival exterior.*2014/);
    assert.match(photo?.verificationUrl??"",/royalnawaab/);
    assert.deepEqual(requested,["Royal Nawaab Pyramid","Stockport Pyramid","File:Stockport.jpg"]);
    requested.length=0;
    assert.equal(await findPlacePhoto({title:"Royal Nawaab Pyramid",lat:51.5,lng:-0.1}),null);
    assert.ok(!requested.includes("Stockport Pyramid"));
  });
  it("finds a geotagged and licensed Commons photograph without an article",async()=>{
    const img={thumburl:"https://thumb.wikimedia.org/venue.jpg",descriptionurl:"https://commons.wikimedia.org/wiki/File:Venue.jpg",mime:"image/jpeg",extmetadata:{Artist:{value:"Author"},LicenseShortName:{value:"CC BY-SA 4.0"},LicenseUrl:{value:"https://creativecommons.org/licenses/by-sa/4.0/"}}};
    globalThis.fetch=async url=>{
      const q=new URL(String(url));
      return json({query:{pages:q.hostname==="commons.wikimedia.org"&&q.searchParams.get("generator")==="search"?[
        {title:"File:Different Restaurant.jpg",coordinates:[{lat:53.4,lon:-2.2}],imageinfo:[img]},
        {title:"File:Example Cafe menu.jpg",coordinates:[{lat:53.4,lon:-2.2}],imageinfo:[img]},
        {title:"File:Example Cafe far.jpg",coordinates:[{lat:54,lon:-2.2}],imageinfo:[img]},
        {title:"File:Example Cafe.jpg",coordinates:[{lat:53.4,lon:-2.2}],imageinfo:[{...img,thumburl:"https://not-wikimedia.example/photo.jpg"}]},
        {title:"File:Example Cafe exterior.jpg",coordinates:[{lat:53.4001,lon:-2.2}],imageinfo:[img]},
      ]:[]}});
    };
    const p=await findPlacePhoto({title:"Example Cafe",lat:53.4,lng:-2.2});
    assert.equal(p?.url,img.thumburl);
    assert.match(p?.caption??"",/Location-matched/);
    const excluded=await findPlacePhoto({title:"Example Cafe",lat:53.4,lng:-2.2,excludeUrl:img.thumburl});
    assert.equal(excluded,null);
  });
  it("never uses a nearby unrelated photo or an image without location and licence",async()=>{
    const img={thumburl:"https://thumb.wikimedia.org/unknown.jpg",descriptionurl:"https://commons.wikimedia.org/wiki/File:Unknown.jpg",mime:"image/jpeg",extmetadata:{Artist:{value:"Author"},LicenseShortName:{value:"All rights reserved"},LicenseUrl:{value:"https://creativecommons.org/licenses/by/4.0/"}}};
    globalThis.fetch=async url=>json({query:{pages:new URL(String(url)).hostname==="commons.wikimedia.org"?[
      {title:"File:Unknown Cafe.jpg",imageinfo:[img]},
      {title:"File:Unknown Cafe exterior.jpg",coordinates:[{lat:53.4,lon:-2.2}],imageinfo:[img]},
      {title:"File:Other Cafe.jpg",coordinates:[{lat:53.4,lon:-2.2}],imageinfo:[{...img,extmetadata:{...img.extmetadata,LicenseShortName:{value:"CC BY 4.0"}}}]},
    ]:[]}});
    assert.equal(await findPlacePhoto({title:"Unknown Cafe",lat:53.4,lng:-2.2}),null);
  });
});
