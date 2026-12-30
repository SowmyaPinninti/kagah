import { afterEach, describe, it } from "vitest";
import assert from "node:assert/strict";
import { isUkPostcode, lookupLocation } from "./location";

const originalFetch = globalThis.fetch;
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const place = (name: string, admin1 = "England", country_code = "GB") => ({
  name, admin1, country_code, latitude: 52.7, longitude: -2.7,
});
afterEach(() => { globalThis.fetch = originalFetch; });

describe("UK location search", () => {
  it("recognises full postcodes and normalises compact lower-case input", async () => {
    assert.equal(isUkPostcode("sw1a1aa"), true);
    assert.equal(isUkPostcode("GIR 0AA"), true);
    assert.equal(isUkPostcode("Shrewsbury"), false);
    globalThis.fetch = async (url) => {
      assert.equal(String(url), "https://api.postcodes.io/postcodes/SW1A%201AA");
      return json({ result: { postcode: "SW1A 1AA", latitude: 51.5, longitude: -0.1, admin_district: "Westminster", country: "England" } });
    };
    const result = await lookupLocation("sw1a1aa");
    assert.equal(result.source, "live");
    assert.equal(result.provider, "Postcodes.io");
    assert.equal(result.data?.label, "SW1A 1AA, Westminster");
  });
  it("uses a UK-restricted named-place search and prefers exact matches", async () => {
    globalThis.fetch = async (url) => {
      const parsed = new URL(String(url));
      assert.equal(parsed.hostname, "geocoding-api.open-meteo.com");
      assert.equal(parsed.searchParams.get("countryCode"), "GB");
      assert.equal(parsed.searchParams.get("name"), "Shrewsbury");
      return json({ results: [place("Shrewsbury", "Massachusetts", "US"), place("Shrewsbury Abbey"), place("Shrewsbury")] });
    };
    const result = await lookupLocation("Shrewsbury");
    assert.equal(result.data?.label, "Shrewsbury, England");
    assert.equal(result.source, "live");
    assert.equal(result.provider, "Open-Meteo / GeoNames");
  });
  it("respects a region qualifier for ambiguous names", async () => {
    globalThis.fetch = async (url) => {
      assert.equal(new URL(String(url)).searchParams.get("name"), "Newport");
      return json({ results: [place("Newport", "England"), place("Newport", "Wales")] });
    };
    assert.equal((await lookupLocation("Newport, Wales")).data?.label, "Newport, Wales");
    assert.equal((await lookupLocation("Newport, Scotland")).data, null);
  });
  it("rejects non-UK and invalid coordinates without sample fallback", async () => {
    globalThis.fetch = async () => json({ results: [
      place("Elsewhere", "New York", "US"),
      { ...place("Elsewhere"), latitude: 999 },
    ] });
    assert.equal((await lookupLocation("Elsewhere")).data, null);
  });
  it("handles missing results and invalid postcode", async () => {
    globalThis.fetch = async () => json({});
    assert.equal((await lookupLocation("zzzznonexistent")).data, null);
    globalThis.fetch = async () => json({}, 404);
    assert.equal((await lookupLocation("ZZ9 9ZZ")).data, null);
  });
  it("rejects provider failures instead of returning sample results and allows retries", async () => {
    globalThis.fetch = async () => json({}, 503);
    await assert.rejects(lookupLocation("Oxford"), /temporarily unavailable/);
    globalThis.fetch = async () => { throw new Error("offline"); };
    await assert.rejects(lookupLocation("Oxford"), /temporarily unavailable/);
    globalThis.fetch = async () => json({ results: [place("Oxford")] });
    assert.equal((await lookupLocation("Oxford")).data?.label, "Oxford, England");
  });
  it("caches successful normalised lookups", async () => {
    let calls = 0;
    globalThis.fetch = async () => { calls++; return json({ results: [place("Bath")] }); };
    await lookupLocation("Bath");
    assert.equal((await lookupLocation("  BATH  ")).data?.query, "BATH");
    assert.equal(calls, 1);
  });
  it("does not request blank or short queries", async () => {
    globalThis.fetch = async () => { throw new Error("unexpected request"); };
    assert.equal((await lookupLocation(" ")).data, null);
    assert.equal((await lookupLocation("a")).data, null);
    await assert.rejects(lookupLocation("a".repeat(101)), /100 characters/);
  });
});
