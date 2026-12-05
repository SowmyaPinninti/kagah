// @vitest-environment node
import assert from "node:assert/strict";
import { afterEach, describe, it } from "vitest";
import { discoverFood, classifyFood } from "./food-discovery";
import { foodReferences } from "./food-reference";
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
    assert.equal(calls,1);
    globalThis.fetch=async url=>String(url).includes("en.wikipedia.org") ?
      json({query:{pages:[{coordinates:[{lat:52.71,lon:-2.75}],pageimage:"right.jpg"}]}}) :
      json({query:{pages:[{imageinfo:[{thumburl:"https://upload.wikimedia.org/right.jpg",descriptionurl:"https://commons.wikimedia.org/wiki/File:right.jpg",extmetadata:{Artist:{value:"Photographer"},LicenseShortName:{value:"CC BY-SA 4.0"},LicenseUrl:{value:"https://creativecommons.org/licenses/by-sa/4.0/"}}}]}]}});
    assert.equal((await findPlacePhoto({title:"Right castle",lat:52.71,lng:-2.75}))?.author,"Photographer");
  });
});
