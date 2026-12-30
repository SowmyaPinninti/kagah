/** Every result says where it came from so the UI never passes mock data off as live. */
export type DataSource = "mock" | "live" | "reference";

export interface Sourced<T> { source: DataSource; provider: string; data: T }

export interface GeoLocation { query: string; label: string; lat: number; lng: number; region: string }

export type AttractionCategory = "heritage" | "nature" | "museums" | "coast" | "family" | "nightlife";

export interface Attraction {
  id: string; name: string; category: AttractionCategory; city: string;
  lat: number; lng: number; priceGBP?: number; rating?: number; blurb: string; detailsUrl?: string; website?: string; fee?: string; openingHours?: string; market?: boolean;
}
export interface Restaurant {
  id: string; name: string; cuisine: string; city: string; lat: number; lng: number;
  priceLevel: 1 | 2 | 3; avgPerPersonGBP: number;
}
export interface TransportOption { mode: "train" | "coach" | "car"; from: string; to: string; durationMin: number; fareGBP: number }

export interface TripRequest {
  destination: string; startDate: string; endDate: string; travellers: number;
  budgetGBP: number; interests: AttractionCategory[]; origin?: string;
}
export interface BudgetBreakdown {
  nights: number; accommodation: number; food: number; activities: number; transport: number;
  total: number; budget: number; remaining: number; withinBudget: boolean;
}
export interface ItineraryDay { day: number; date: string; items: { time: string; title: string; kind: "attraction" | "food" | "travel" }[] }
export interface Itinerary { destination: string; days: ItineraryDay[]; budget: BudgetBreakdown }

export type AgentCard =
  | { type: "attractions"; source: DataSource; items: Attraction[] }
  | { type: "restaurants"; source: DataSource; items: Restaurant[] }
  | { type: "transport"; source: DataSource; items: TransportOption[] }
  | { type: "budget"; source: DataSource; budget: BudgetBreakdown }
  | { type: "discovery"; source: DataSource; destination: string; query?: string; foodCategory?: import("./food-types").FoodCategory; section: "food" | "stays" | "shopping" | "events" }
  | { type: "location"; source: DataSource; location: GeoLocation };

export interface AgentReply { text: string; cards: AgentCard[]; engine: "rules-mock" | "rules-live" | "llm" }
