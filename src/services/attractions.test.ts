// @vitest-environment node
import { afterEach, describe, it } from "vitest";
import assert from "node:assert/strict";
import { findNearbyAttractions } from "./attractions";

const fetchOriginal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchOriginal; });
const node = (id: number, lat: number, lon: number, tags: Record<string, string>) => ({ type: "node", id, lat, lon, tags });
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
describe("Resilient nearby attractions", () => {
  it("uses a named bounding-box search, excludes distant results and sorts nearest first", async () => {
    globalThis.fetch = async (_url, init) => {
      const query = (init?.body as URLSearchParams).get("data")!;
      assert.match(query, /out:json\]\[timeout:6\]/);
      assert.match(query, /nwr\(51\./);
      assert.match(query, /name\(:en\)/);
      assert.doesNotMatch(query, /around:/);
      return json({ elements: [
        node(1, 51.52, -0.1, { name: "Park", leisure: "park" }),
        node(2, 51.5, -0.1, { name: "Museum", tourism: "museum", historic: "yes" }),
        node(2, 51.5, -0.1, { name: "Museum", tourism: "museum" }),
        node(3, 51.8, -0.1, { name: "Far away", tourism: "attraction" }),
        node(4, 51.5, -0.1, { leisure: "park" }),
      ] });
    };
    const result = await findNearbyAttractions(51.5, -0.1);
    assert.equal(result.source, "live");
    assert.deepEqual(result.data.map(p => p.name), ["Museum", "Park"]);
    assert.equal(result.data[0]?.category, "museums");
    assert.equal(result.data[0]?.priceGBP, undefined);
  });
  it("uses the backup endpoint after a timeout", async () => {
    const calls: string[] = [];
    globalThis.fetch = async url => {
      calls.push(String(url));
      if (calls.length === 1) throw new DOMException("Operation aborted due to timeout", "TimeoutError");
      return json({ elements: [node(8, 52.7, -2.7, { name: "Castle", historic: "castle" })] });
    };
    const result = await findNearbyAttractions(52.7, -2.7);
    assert.equal(calls.length, 2);
    assert.match(calls[1]!, /overpass.private.coffee/);
    assert.match(result.provider, /Private.coffee/);
    assert.equal(result.data[0]?.name, "Castle");
  });
  it("rejects partial responses and reports a friendly failure when both endpoints fail", async () => {
    globalThis.fetch = async url => String(url).includes("private.coffee")
      ? json({}, 503) : json({ elements: [], remark: "runtime error: timeout" });
    await assert.rejects(findNearbyAttractions(53, -2), /temporarily busy or unavailable/);
    globalThis.fetch = async () => json({ elements: [] });
    assert.deepEqual((await findNearbyAttractions(53, -2)).data, []);
  });
  it("shares concurrent requests and caches a successful result", async () => {
    let calls = 0;
    globalThis.fetch = async () => { calls++; return json({ elements: [] }); };
    await Promise.all([findNearbyAttractions(54, -3), findNearbyAttractions(54, -3)]);
    await findNearbyAttractions(54, -3);
    assert.equal(calls, 1);
  });
  it("does not request a provider for invalid coordinates", async () => {
    globalThis.fetch = async () => { throw new Error("unexpected"); };
    await assert.rejects(findNearbyAttractions(999, 0), /valid latitude/);
  });
});
