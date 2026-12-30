import type { GeoLocation, Sourced } from "./types";

const POSTCODE_RE = /^(?:[A-Z]{1,2}\d[A-Z\d]?|GIR)\s*\d[A-Z]{2}$/i;
export const isUkPostcode = (q: string) => POSTCODE_RE.test(q.trim());

type Place = {
  name?: string; latitude?: number; longitude?: number;
  country_code?: string; admin1?: string; admin2?: string;
};
type PostcodeResult = {
  postcode?: string; latitude?: number; longitude?: number;
  admin_district?: string | null; country?: string;
};

function validCoordinates(lat: unknown, lng: unknown): lat is number {
  return typeof lat === "number" && Number.isFinite(lat) && Math.abs(lat) <= 90
    && typeof lng === "number" && Number.isFinite(lng) && Math.abs(lng) <= 180;
}
const normalize = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();

const CACHE_LIMIT = 100;
const CACHE_TTL = 10 * 60 * 1000;
const cache = new Map<string, { expires: number; result: Sourced<GeoLocation | null> }>();

async function findPostcode(q: string): Promise<Sourced<GeoLocation | null>> {
  const provider = "Postcodes.io";
  const compact = q.toUpperCase().replace(/\s/g, "");
  const postcode = compact.slice(0, -3) + " " + compact.slice(-3);
  const response = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(postcode)}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 404) return { source: "live", provider, data: null };
  if (!response.ok) throw new Error("Postcode search is temporarily unavailable. Please try again.");
  const payload = await response.json() as { result?: PostcodeResult | null };
  const r = payload.result;
  if (!r || !validCoordinates(r.latitude, r.longitude) || typeof r.longitude !== "number") {
    return { source: "live", provider, data: null };
  }
  return {
    source: "live", provider,
    data: {
      query: q, label: [r.postcode || postcode, r.admin_district].filter(Boolean).join(", "),
      lat: r.latitude, lng: r.longitude, region: r.country || "United Kingdom",
    },
  };
}

/** Open-Meteo's public geocoding API is used for the non-commercial prototype.
 * Data is sourced from GeoNames. Review provider terms before commercial deployment.
 */
async function findPlace(q: string): Promise<Sourced<GeoLocation | null>> {
  const provider = "Open-Meteo / GeoNames";
  const [name, ...qualifiers] = q.split(",").map((part) => part.trim());
  if (!name || name.length < 2) return { source: "live", provider, data: null };
  const params = new URLSearchParams({ name, countryCode: "GB", count: "10", language: "en", format: "json" });
  const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("UK place search is temporarily unavailable. Please try again.");
  const payload = await response.json() as { results?: Place[]; error?: boolean };
  if (payload.error) throw new Error("The location provider could not complete the search. Please try again.");
  const places = (payload.results ?? []).filter((r) =>
    r.country_code === "GB" && typeof r.name === "string" && r.name.trim()
    && validCoordinates(r.latitude, r.longitude));
  const requested = normalize(name);
  const matches = places.filter((p) => qualifiers.every((part) =>
    [p.admin1, p.admin2, "United Kingdom", "UK", "GB"].some((region) => normalize(region ?? "") === normalize(part))));
  const r = matches.find((p) => normalize(p.name ?? "") === requested) ?? matches[0];
  if (!r || typeof r.latitude !== "number" || typeof r.longitude !== "number") {
    return { source: "live", provider, data: null };
  }
  const label = [...new Set([r.name, r.admin2, r.admin1].filter(Boolean))].join(", ");
  return {
    source: "live", provider,
    data: { query: q, label, lat: r.latitude, lng: r.longitude, region: r.admin1 || "United Kingdom" },
  };
}

/** Search UK postcodes or named places without falling back to sample coordinates. */
export async function lookupLocation(query: string): Promise<Sourced<GeoLocation | null>> {
  const q = query.trim().replace(/\s+/g, " ");
  if (!q || q.length < 2) return { source: "live", provider: "Location search", data: null };
  if (q.length > 100) throw new Error("Enter a destination or postcode of up to 100 characters.");
  const postcode = isUkPostcode(q);
  const key = postcode ? "postcode:" + normalize(q).replace(/ /g, "") : "place:" + normalize(q);
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return { ...cached.result, data: cached.result.data ? { ...cached.result.data, query: q } : null };
  try {
    const result = await (postcode ? findPostcode(q) : findPlace(q));
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value!);
    cache.set(key, { expires: Date.now() + CACHE_TTL, result });
    return result;
  } catch {
    throw new Error(postcode ? "Postcode search is temporarily unavailable. Please try again." : "UK place search is temporarily unavailable. Please try again.");
  }
}
