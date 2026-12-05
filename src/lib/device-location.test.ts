// @vitest-environment node
import { afterEach, describe, it } from "vitest";
import assert from "node:assert/strict";
import { requestApproximateLocation } from "./device-location";

const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
afterEach(() => {
  if (original) Object.defineProperty(globalThis, "navigator", original);
  else Reflect.deleteProperty(globalThis, "navigator");
});
const mock = (geolocation: unknown) => Object.defineProperty(globalThis, "navigator", {
  configurable: true, value: { geolocation },
});
describe("Opt-in device location", () => {
  it("rounds coordinates before returning them", async () => {
    mock({ getCurrentPosition: (ok: (position: unknown) => void) => ok({ coords: { latitude: 52.712345, longitude: -2.765432 } }) });
    assert.deepEqual(await requestApproximateLocation(), { lat: 52.71, lng: -2.77 });
  });
  it("provides a manual search fallback when permission is denied", async () => {
    mock({ getCurrentPosition: (_ok: unknown, fail: (error: unknown) => void) => fail({ code: 1 }) });
    await assert.rejects(requestApproximateLocation(), /permission was denied/);
  });
  it("provides a fallback when location is unsupported", async () => {
    mock(undefined);
    await assert.rejects(requestApproximateLocation(), /unavailable/);
  });
});
