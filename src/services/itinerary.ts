import { findAttractions } from "./attractions";
import { findRestaurants } from "./restaurants";
import { calculateBudget, nightsBetween } from "./budget";
import type { Itinerary, TripRequest } from "./types";

export function generateItinerary(req: TripRequest, transportPerPersonGBP = 0): Itinerary {
  const sights = findAttractions({ city: req.destination, categories: req.interests }).data;
  const pool = sights.length ? sights : findAttractions({ city: req.destination }).data;
  const food = findRestaurants({ city: req.destination }).data;
  const n = nightsBetween(req.startDate, req.endDate) + 1;
  const days = Array.from({ length: n }, (_, d) => {
    const date = new Date(new Date(req.startDate).getTime() + d * 86_400_000).toISOString().slice(0, 10);
    const items: Itinerary["days"][number]["items"] = [];
    if (d === 0 && req.origin) items.push({ time: "09:00", title: `Travel from ${req.origin}`, kind: "travel" });
    const s = pool[d % Math.max(pool.length, 1)];
    if (s) items.push({ time: "11:00", title: s.name, kind: "attraction" });
    const f = food[d % Math.max(food.length, 1)];
    items.push({ time: "13:00", title: f ? `Lunch at ${f.name}` : "Lunch nearby", kind: "food" });
    const s2 = pool[(d + 1) % Math.max(pool.length, 1)];
    if (s2 && s2 !== s) items.push({ time: "15:30", title: s2.name, kind: "attraction" });
    return { day: d + 1, date, items };
  });
  return { destination: req.destination, days, budget: calculateBudget({ ...req, transportPerPersonGBP }) };
}
