import { MOCK_RESTAURANTS } from "./mockData";
import type { Restaurant, Sourced } from "./types";

export function findRestaurants(opts: { city?: string; maxPriceLevel?: number }): Sourced<Restaurant[]> {
  const data = MOCK_RESTAURANTS.filter((r) =>
    (!opts.city || r.city.toLowerCase() === opts.city.toLowerCase()) &&
    (!opts.maxPriceLevel || r.priceLevel <= opts.maxPriceLevel));
  return { source: "mock", provider: "sample restaurants", data };
}
