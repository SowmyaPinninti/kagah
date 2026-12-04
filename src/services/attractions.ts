import { MOCK_ATTRACTIONS } from "./mockData";
import type { Attraction, AttractionCategory, Sourced } from "./types";

export function findAttractions(opts: { city?: string; categories?: AttractionCategory[] }): Sourced<Attraction[]> {
  const data = MOCK_ATTRACTIONS.filter((a) =>
    (!opts.city || a.city.toLowerCase() === opts.city.toLowerCase()) &&
    (!opts.categories?.length || opts.categories.includes(a.category)));
  return { source: "mock", provider: "sample attractions", data };
}
