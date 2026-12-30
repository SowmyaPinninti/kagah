export const FOOD_CATEGORIES = [
  { id: "all", label: "All food", query: "restaurants and dessert shops" },
  { id: "indian", label: "Indian & South Asian", query: "Indian and South Asian restaurants" },
  { id: "british", label: "British & local", query: "traditional British restaurants and pubs" },
  { id: "world", label: "World cuisines", query: "international restaurants" },
  { id: "dessert", label: "Desserts", query: "dessert shops and sweet cafés" },
  { id: "gelato", label: "Gelato & ice cream", query: "gelato and ice cream shops" },
  { id: "waffles", label: "Waffles & crêpes", query: "waffle and crepe dessert shops" },
] as const;
export type FoodCategory = typeof FOOD_CATEGORIES[number]["id"];
export interface FoodPlace {
  id: string; name: string; address: string; category: Exclude<FoodCategory, "all"> | "unclassified"; cuisine: string;
  categories?: FoodCategory[]; lat?: number; lng?: number; source: "live" | "reference"; provider?: "osm" | "fsa"; sourceUrl: string; cuisineSourceUrl?: string; openingHours?: string;
  dish?: string; priceGBP?: number; priceNote?: string; menuUrl?: string; dishWiki?: string; review?: { stars: number; count: number; asOf: string; url: string };
}
export interface FoodResults { data: FoodPlace[]; liveAvailable: boolean; provider: "osm" | "fsa" | "none"; limited: boolean; cached?: boolean; radiusMiles: number }
export function matchesFood(place: FoodPlace, category: FoodCategory) {
  return category === "all" || category === place.category || place.categories?.includes(category) === true ||
    (category === "dessert" && (place.category === "gelato" || place.category === "waffles"));
}
