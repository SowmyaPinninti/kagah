import { distanceKm } from "./attraction-reference";
import { matchesFood, type FoodCategory, type FoodPlace } from "./food-types";

type City = { lat: number; lng: number; places: FoodPlace[] };
// Official venue source confirms cuisine; coordinates identify the specific Pyramid building.
const verifiedVenues: FoodPlace[] = [
  { id: "food-royal-nawaab-pyramid", name: "Royal Nawaab Pyramid", address: "The Pyramid Building, Kings Valley, Stockport, UK", cuisine: "Indian & Pakistani", category: "indian", source: "reference", lat: 53.40806, lng: -2.17543, sourceUrl: "https://royalnawaab.com/pyramid/", menuUrl: "https://royalnawaab.com/pyramid/" },
];
export function verifiedCuisine(place: FoodPlace): FoodPlace {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const match = verifiedVenues.find(v => norm(v.name) === norm(place.name) && place.lat !== undefined && place.lng !== undefined && distanceKm(place.lat, place.lng, v.lat!, v.lng!) <= 0.15);
  return match ? {...place, category: match.category, cuisine: match.cuisine, cuisineSourceUrl: match.sourceUrl} : place;
}
const cities: City[] = [
  { lat: 52.708, lng: -2.754, places: [
    { id: "food-masala", name: "The Masala", address: "36 St Julian’s Friars, Shrewsbury SY1 1XL, UK", cuisine: "Indian & Bangladeshi", category: "indian", source: "reference",
      sourceUrl: "https://themasala.co.uk/menus.php", menuUrl: "https://themasala.co.uk/onlineorder/", dish: "Paneer tikka starter", priceGBP: 4.95, priceNote: "Takeaway menu example", dishWiki: "Paneer tikka", review: { stars: 4.5, count: 624, asOf: "7 Oct 2026", url: "https://staycation.co.uk/shropshire/restaurants/the-masala" } },
    { id: "food-avatar", name: "Avatar Dining", address: "Mardol, Shrewsbury SY1 1PU, UK", cuisine: "Indian & Nepalese", category: "indian", source: "reference",
      sourceUrl: "https://avatardining.co.uk/", dish: "Chicken momo starter", priceGBP: 7.25, priceNote: "Published menu example", dishWiki: "Momo (food)", review: { stars: 4.7, count: 740, asOf: "7 Oct 2026", url: "https://staycation.co.uk/shropshire/restaurants/avatar-dining" } },
    { id: "food-umai", name: "Umai Sushi & Grill", address: "Golden Cross Passage, Shrewsbury, UK", cuisine: "Japanese", category: "world", source: "reference",
      sourceUrl: "https://staycation.co.uk/shropshire/restaurants/umai-japanese-restaurant", dish: "Sushi", dishWiki: "Sushi", review: { stars: 4.8, count: 2406, asOf: "7 Oct 2026", url: "https://staycation.co.uk/shropshire/restaurants/umai-japanese-restaurant" } },
    { id: "food-old-post", name: "The Old Post Office", address: "1 Milk Street, Shrewsbury SY1 1SZ, UK", cuisine: "Traditional British", category: "british", source: "reference",
      sourceUrl: "https://oldpostofficepub.co.uk/instantweb/AllPost/menu", dish: "Fish & chips", priceGBP: 11.50, priceNote: "Published menu example", dishWiki: "Fish and chips" },
    { id: "food-gelatistry", name: "Gelatistry", address: "1 St Julian's Crescent, Shrewsbury SY1 1UD, UK", cuisine: "Italian artisan gelato", category: "gelato", source: "reference",
      sourceUrl: "https://www.gelatistry.co.uk/", menuUrl: "https://order.storekit.com/gelatistry-1/menu", dish: "Artisan gelato (seasonal 500ml pot example)", priceGBP: 9.75, priceNote: "Seasonal 500ml menu example, not a scoop price", dishWiki: "Gelato", review: { stars: 4.8, count: 166, asOf: "source retrieved 5 Dec 2026; rating date not stated", url: "https://explorereats.com/restaurants/gelatistry-art-of-gelato/" } },
    { id: "food-simply", name: "Simply Sweet", address: "23 Wyle Cop, Shrewsbury SY1 1XB, UK", cuisine: "Dessert café", category: "waffles", categories: ["dessert"], source: "reference",
      sourceUrl: "https://simplysweetshrews.com/", menuUrl: "https://bookables.ai/simply-sweet", dish: "Bubble waffle (base)", priceGBP: 5.95, priceNote: "Third-party menu example; toppings extra", dishWiki: "Egg waffle", review: { stars: 4.7, count: 58, asOf: "7 Oct 2026", url: "https://staycation.co.uk/shropshire/restaurants/simply-sweet" } },
  ] },
  { lat: 55.953, lng: -3.188, places: [
    { id: "food-dishoom-edin", name: "Dishoom Edinburgh", address: "Edinburgh, Scotland, UK", cuisine: "Bombay Indian", category: "indian", source: "reference",
      sourceUrl: "https://www.dishoom.com/menu/edinburgh-all-day/", dish: "Chole puri halwa", priceGBP: 16.10, priceNote: "Published menu example", dishWiki: "Chole bhature" },
    { id: "food-no1", name: "No.1 High Street", address: "1 High Street, Royal Mile, Edinburgh EH1 1SR, UK", cuisine: "Scottish", category: "british", source: "reference",
      sourceUrl: "https://no1highstreetedinburgh.co.uk/", dish: "Haggis, neeps and tatties", priceGBP: 16.55, priceNote: "Published menu example", dishWiki: "Haggis" },
    { id: "food-marys", name: "Mary’s Milk Bar", address: "19 Grassmarket, Edinburgh EH1 2HS, UK", cuisine: "Gelato", category: "gelato", source: "reference",
      sourceUrl: "https://www.marysmilkbar.com/", dish: "Small-batch gelato", dishWiki: "Gelato" },
  ] },
  { lat: 51.753, lng: -1.257, places: [
    { id: "food-dosa-ox", name: "Dosa Park", address: "25 Park End Street, Oxford OX1 1HU, UK", cuisine: "South Indian", category: "indian", source: "reference",
      sourceUrl: "https://www.menuradar.uk/restaurant/oxford/dosa-park-park-end-street", dish: "Masala dosa", priceGBP: 10.95, priceNote: "Third-party delivery menu, July 2026", dishWiki: "Dosa (food)", review: { stars: 4.1, count: 1739, asOf: "Sep 2026", url: "https://www.menuradar.uk/restaurant/oxford/dosa-park-park-end-street" } },
    { id: "food-gd", name: "George & Davis", address: "Little Clarendon Street, Oxford, UK", cuisine: "Ice cream café", category: "gelato", source: "reference",
      sourceUrl: "https://deliveroo.co.uk/menu/oxford/jericho-and-walton-manor/george-and-davis-oxford", dish: "Brownie sundae", priceGBP: 8.70, priceNote: "Delivery menu example", dishWiki: "Sundae" },
  ] },
  { lat: 51.507, lng: -0.128, places: [
    { id: "food-dishoom-lon", name: "Dishoom Covent Garden", address: "Covent Garden, London, UK", cuisine: "Bombay Indian", category: "indian", source: "reference",
      sourceUrl: "https://www.dishoom.com/menu/covent-garden-all-day/", dish: "Chicken Ruby", dishWiki: "Butter chicken" },
    { id: "food-snowflake", name: "Snowflake Luxury Gelato Marble Arch", address: "44 Edgware Road, London W2 2EH, UK", cuisine: "Italian-style gelato and desserts", category: "gelato", categories: ["waffles"], source: "reference",
      sourceUrl: "https://guava.failover.uber.com/gb/store/snowflake-luxury-gelato-marble-arch/3KPhW74YSWKSqVlwZC0OjQ", dish: "Nutella waffle", dishWiki: "Waffle" },
  ] },
];
/** Reference venues are city-level examples, not a measured distance from a postcode. */
export function foodReferences(lat: number, lng: number, category: FoodCategory, radiusKm = 5) {
  return [...verifiedVenues.filter(v => distanceKm(lat, lng, v.lat!, v.lng!) <= radiusKm), ...cities.filter(city => distanceKm(lat, lng, city.lat, city.lng) <= Math.min(radiusKm, 5)).flatMap(city => city.places)].filter(place => matchesFood(place, category)).sort((a,b)=>(b.review?.stars ?? 0)-(a.review?.stars ?? 0) || (b.review?.count ?? 0)-(a.review?.count ?? 0));
}
