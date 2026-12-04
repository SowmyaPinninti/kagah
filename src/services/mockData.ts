import type { Attraction, Restaurant, GeoLocation } from "./types";

/** SAMPLE DATA — illustrative only, not live listings, prices or ratings. */
export const MOCK_PLACES: GeoLocation[] = [
  { query: "london", label: "London", lat: 51.5074, lng: -0.1278, region: "England" },
  { query: "edinburgh", label: "Edinburgh", lat: 55.9533, lng: -3.1883, region: "Scotland" },
  { query: "bath", label: "Bath", lat: 51.3811, lng: -2.359, region: "England" },
  { query: "york", label: "York", lat: 53.959, lng: -1.0815, region: "England" },
  { query: "cardiff", label: "Cardiff", lat: 51.4816, lng: -3.1791, region: "Wales" },
  { query: "lake district", label: "Lake District", lat: 54.4609, lng: -3.0886, region: "England" },
];

export const MOCK_ATTRACTIONS: Attraction[] = [
  { id: "a1", name: "Riverside Castle Walk", category: "heritage", city: "London", lat: 51.508, lng: -0.076, priceGBP: 30, rating: 4.6, blurb: "Sample heritage site by the river." },
  { id: "a2", name: "City Natural History Hall", category: "museums", city: "London", lat: 51.496, lng: -0.176, priceGBP: 0, rating: 4.7, blurb: "Sample free museum." },
  { id: "a3", name: "Hilltop Castle", category: "heritage", city: "Edinburgh", lat: 55.9486, lng: -3.1999, priceGBP: 20, rating: 4.5, blurb: "Sample castle above the old town." },
  { id: "a4", name: "Volcano Hill Hike", category: "nature", city: "Edinburgh", lat: 55.944, lng: -3.1618, priceGBP: 0, rating: 4.8, blurb: "Sample city-centre hike." },
  { id: "a5", name: "Roman Spa Baths", category: "heritage", city: "Bath", lat: 51.3811, lng: -2.3597, priceGBP: 27, rating: 4.6, blurb: "Sample Roman-era site." },
  { id: "a6", name: "Medieval Walls Trail", category: "heritage", city: "York", lat: 53.962, lng: -1.083, priceGBP: 0, rating: 4.7, blurb: "Sample walking trail." },
  { id: "a7", name: "Railway Museum", category: "family", city: "York", lat: 53.96, lng: -1.096, priceGBP: 0, rating: 4.6, blurb: "Sample family museum." },
  { id: "a8", name: "Bay Waterfront", category: "coast", city: "Cardiff", lat: 51.4637, lng: -3.1644, priceGBP: 0, rating: 4.4, blurb: "Sample coastal promenade." },
  { id: "a9", name: "Lakeside Fell Walk", category: "nature", city: "Lake District", lat: 54.43, lng: -2.96, priceGBP: 0, rating: 4.9, blurb: "Sample fell walk." },
  { id: "a10", name: "Late-night Jazz Cellar", category: "nightlife", city: "London", lat: 51.513, lng: -0.131, priceGBP: 25, rating: 4.5, blurb: "Sample music venue." },
];

export const MOCK_RESTAURANTS: Restaurant[] = [
  { id: "r1", name: "The Sample Pie House", cuisine: "British", city: "London", lat: 51.51, lng: -0.09, priceLevel: 2, avgPerPersonGBP: 25 },
  { id: "r2", name: "Old Town Bistro", cuisine: "Scottish", city: "Edinburgh", lat: 55.95, lng: -3.19, priceLevel: 2, avgPerPersonGBP: 28 },
  { id: "r3", name: "Georgian Tearoom", cuisine: "Afternoon tea", city: "Bath", lat: 51.382, lng: -2.36, priceLevel: 2, avgPerPersonGBP: 22 },
  { id: "r4", name: "Shambles Kitchen", cuisine: "Modern British", city: "York", lat: 53.959, lng: -1.08, priceLevel: 2, avgPerPersonGBP: 24 },
  { id: "r5", name: "Harbour Fish Bar", cuisine: "Seafood", city: "Cardiff", lat: 51.465, lng: -3.165, priceLevel: 1, avgPerPersonGBP: 14 },
  { id: "r6", name: "Fellside Inn", cuisine: "Pub", city: "Lake District", lat: 54.43, lng: -2.97, priceLevel: 2, avgPerPersonGBP: 20 },
];
