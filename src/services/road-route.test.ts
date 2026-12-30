// @vitest-environment node
import { afterEach, describe, it } from "vitest";
import assert from "node:assert/strict";
import { getRoadRoute } from "./road-route";
import { estimateFuelCost } from "./transport-cost";

const originalFetch = globalThis.fetch;
const originalNow = Date.now;
afterEach(() => { globalThis.fetch = originalFetch; Date.now = originalNow; });
const a = { query: "Oxford", label: "Oxford", region: "England", lat: 51.75, lng: -1.25 };
const b = { query: "Bath", label: "Bath", region: "England", lat: 51.38, lng: -2.36 };
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
describe("Road routing and fuel estimate", () => {
  it("calculates one-way fuel costs using input assumptions", () => {
    assert.equal(estimateFuelCost(200, 6.5, 1.45), 18.85);
    assert.equal(estimateFuelCost(0, 6.5, 1.45), 0);
    assert.throws(() => estimateFuelCost(200, -6, 1.45));
  });
  it("converts route distance and time, caches identical requests and throttles others", async () => {
    let calls = 0;
    Date.now = () => 100000;
    globalThis.fetch = async (url) => {
      assert.match(String(url), /routed-car\/route\/v1\/driving\/-1\.2500,51\.7500;-2\.3600,51\.3800/);
      calls++;
      return response({ code: "Ok", routes: [{ distance: 125400, duration: 7200 }] });
    };
    const first = await getRoadRoute(a, b);
    assert.deepEqual(first.data, { distanceKm: 125.4, durationMin: 120 });
    assert.equal(first.source, "live");
    await getRoadRoute(a, b);
    assert.equal(calls, 1);
    await assert.rejects(getRoadRoute(b, a), /busy/);
  });
  it("handles no route without inventing a journey", async () => {
    Date.now = () => 200000;
    globalThis.fetch = async () => response({ code: "NoRoute" }, 400);
    assert.equal((await getRoadRoute(b, a)).data, null);
  });
  it("rejects invalid coordinates and malformed provider responses", async () => {
    Date.now = () => 300000;
    await assert.rejects(getRoadRoute({ ...a, lat: 999 }, b), /Invalid/);
    globalThis.fetch = async () => response({ code: "Ok", routes: [{ distance: -1, duration: 100 }] });
    await assert.rejects(getRoadRoute(a, { ...b, lng: -2.35 }), /invalid response/);
  });
});
