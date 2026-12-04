import { MOCK_PLACES } from "./mockData";
import type { GeoLocation, Sourced } from "./types";

const POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
export const isUkPostcode = (q: string) => POSTCODE_RE.test(q.trim());

/** Postcodes use postcodes.io (free, keyless, live). Place names use sample data until a geocoder is connected. */
export async function lookupLocation(query: string): Promise<Sourced<GeoLocation | null>> {
  const q = query.trim();
  if (isUkPostcode(q)) {
    try {
      const res = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(q)}`);
      if (res.ok) {
        const j = (await res.json()) as { result: { postcode: string; latitude: number; longitude: number; admin_district: string; country: string } };
        const r = j.result;
        return { source: "live", provider: "postcodes.io", data: { query: q, label: `${r.postcode}, ${r.admin_district}`, lat: r.latitude, lng: r.longitude, region: r.country } };
      }
      return { source: "live", provider: "postcodes.io", data: null };
    } catch { /* fall through to mock */ }
  }
  const hit = MOCK_PLACES.find((p) => q.toLowerCase().includes(p.query)) ?? null;
  return { source: "mock", provider: "sample places", data: hit };
}
