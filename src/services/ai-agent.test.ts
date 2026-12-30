import { afterEach, describe, expect, it, vi } from "vitest";
import { runAgent } from "./agent";
import { parseToolPlan, runAiAgent } from "./ai-agent";
import type { AgentReply } from "./types";
const reply:AgentReply={engine:"rules-live",text:"Results",cards:[]};
afterEach(()=>vi.unstubAllGlobals());
describe("AI tool routing",()=>{
  it("preserves original postcode and cuisine for the Explore handoff",async()=>{
    vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify({result:{postcode:"SK4 2JU",latitude:53.408,longitude:-2.175,admin_district:"Stockport",country:"England"}}))));
    const result=await runAgent("Indian restaurants near SK4 2JU");
    expect(result.cards.find(c=>c.type==="discovery")).toMatchObject({destination:"SK4 2JU, Stockport",query:"SK4 2JU",foodCategory:"indian",section:"food"});
  });
  it("rejects unknown tools and invalid budgets",()=>{
    expect(parseToolPlan('{"destination":"York","intents":["execute"]}')).toBeNull();
    expect(parseToolPlan('{"destination":"York","intents":["budget"],"budget":-1}')).toBeNull();
  });
  it("does not call gateway unless explicitly enabled",async()=>{
    const fetcher=vi.fn();vi.stubGlobal("fetch",fetcher);
    const fallback=vi.fn(async()=>reply);
    expect(await runAiAgent("York",{LOVABLE_API_KEY:"test"},fallback)).toEqual(reply);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("routes a validated plan to tools",async()=>{
    vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({destination:"York",intents:["food","stays"]})}}]}))));
    const fallback=vi.fn(async(_message:string)=>reply);
    const result=await runAiAgent("Where to sleep and eat?",{KAGAH_AI_ENABLED:"true",KAGAH_AI_MODEL:"test",LOVABLE_API_KEY:"test"},fallback);
    expect(fallback).toHaveBeenCalledWith("food hotels in York");
    expect(result.engine).toBe("llm");
  });
  it("falls back if gateway fails",async()=>{
    vi.stubGlobal("fetch",vi.fn(async()=>new Response("",{status:429})));
    const result=await runAiAgent(" food in York",{KAGAH_AI_ENABLED:"true",KAGAH_AI_MODEL:"test",LOVABLE_API_KEY:"test"},async()=>reply);
    expect(result.engine).toBe("rules-live");
  });
});
