import { distanceKm } from "./attraction-reference";
import type { FoodPlace } from "./food-types";

type Establishment = {
  FHRSID?: number; BusinessName?: string; BusinessTypeID?: number;
  AddressLine1?: string; AddressLine2?: string; AddressLine3?: string; AddressLine4?: string; PostCode?: string;
  geocode?: { latitude?: string | number | null; longitude?: string | number | null };
};
function coordinate(value: unknown): number {
  return typeof value === "number" || (typeof value === "string" && value.trim()) ? Number(value) : NaN;
}

/** Independent UK register fallback. Business type is not a verified cuisine or consumer rating. */
export async function discoverRegisteredFood(lat: number, lng: number, radiusMiles: number): Promise<FoodPlace[] | null> {
  const params = new URLSearchParams({
    latitude: String(lat), longitude: String(lng), maxDistanceLimit: String(radiusMiles),
    businessTypeId: "1", sortOptionKey: "distance", pageNumber: "1", pageSize: "100",
  });
  try {
    const response = await fetch("https://api.ratings.food.gov.uk/Establishments?" + params, {
      headers: { "x-api-version": "2", Accept: "application/json" }, signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) { console.warn("Food Standards Agency HTTP", response.status); return null; }
    const payload = await response.json() as { establishments?: Establishment[] };
    if (!Array.isArray(payload.establishments)) return null;
    const places: FoodPlace[] = [];
    for (const e of payload.establishments) {
      if (!e || typeof e.BusinessName !== "string" || !e.BusinessName.trim() || !Number.isSafeInteger(e.FHRSID) || e.BusinessTypeID !== 1) continue;
      const pLat = coordinate(e.geocode?.latitude), pLng = coordinate(e.geocode?.longitude);
      if (!Number.isFinite(pLat) || !Number.isFinite(pLng) || Math.abs(pLat) > 90 || Math.abs(pLng) > 180 ||
          distanceKm(lat, lng, pLat, pLng) > radiusMiles * 1.609344) continue;
      const address = [e.AddressLine1, e.AddressLine2, e.AddressLine3, e.AddressLine4, e.PostCode].filter(s => typeof s === "string" && s.trim()).join(", ");
      if (!address || typeof e.PostCode !== "string" || !e.PostCode.trim()) continue;
      places.push({
        id: "fsa-food-" + e.FHRSID, name: e.BusinessName.trim(), address,
        category: "unclassified", cuisine: "Restaurant / café / canteen · cuisine not listed",
        lat: pLat, lng: pLng, source: "live", provider: "fsa",
        sourceUrl: "https://ratings.food.gov.uk/business/" + e.FHRSID,
      });
    }
    return [...new Map(places.map(p => [p.id, p])).values()]
      .sort((a,b) => distanceKm(lat,lng,a.lat!,a.lng!) - distanceKm(lat,lng,b.lat!,b.lng!)).slice(0,60);
  } catch (error) {
    console.warn("Food Standards Agency request failed", error instanceof Error ? error.name : "UnknownError");
    return null;
  }
}
