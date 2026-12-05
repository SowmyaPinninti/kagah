import { lookupLocation } from "./location";
import { findAttractions } from "./attractions";
import { findRestaurants } from "./restaurants";
import { searchTransport } from "./transport";
import { calculateBudget } from "./budget";
import { MOCK_PLACES } from "./mockData";
import type { AgentCard, AgentReply, AttractionCategory } from "./types";

/**
 * Orchestrates the travel tools. Today it routes by keywords (no LLM).
 * Future: replace `planToolCalls` with an LLM tool-calling step run inside a server function.
 */
const CATS: AttractionCategory[] = ["heritage", "nature", "museums", "coast", "family", "nightlife"];

export async function runAgent(message: string): Promise<AgentReply> {
  const m = message.toLowerCase();
  const cards: AgentCard[] = [];
  const cities = MOCK_PLACES.filter((p) => m.includes(p.query)).map((p) => p.label);
  const city = cities[0];

  const locationQuery = message.match(/[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}/i)?.[0] ?? city;
  let locationUnavailable = false;
  if (locationQuery) {
    try {
      const loc = await lookupLocation(locationQuery);
      if (loc.data) cards.push({ type: "location", source: loc.source, location: loc.data });
    } catch { locationUnavailable = true; }
  }

  if (/(see|do|visit|attraction|things|castle|museum|walk|hike)/.test(m) || CATS.some((c) => m.includes(c))) {
    const r = findAttractions({ ...(city ? { city } : {}), categories: CATS.filter((c) => m.includes(c)) });
    cards.push({ type: "attractions", source: r.source, items: r.data.slice(0, 4) });
  }
  if (/(eat|food|restaurant|dinner|lunch|pub)/.test(m)) {
    const r = findRestaurants(city ? { city } : {});
    cards.push({ type: "restaurants", source: r.source, items: r.data.slice(0, 4) });
  }
  if (/(train|coach|travel from|get to|transport|drive)/.test(m) && cities.length >= 2) {
    const r = searchTransport(cities[0]!, cities[1]!);
    cards.push({ type: "transport", source: r.source, items: r.data });
  }
  const money = m.match(/£\s?(\d+)/);
  if (money) {
    const start = new Date().toISOString().slice(0, 10);
    const end = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    cards.push({ type: "budget", source: "mock", budget: calculateBudget({ startDate: start, endDate: end, travellers: 2, budgetGBP: Number(money[1]) }) });
  }

  const text = cards.length
    ? `Here's what I found${city ? ` for ${city}` : ""}. Results marked "Sample" are placeholder data, not live listings.`
    : "Try asking e.g. \"things to do in York\", \"where to eat in Bath\", \"train from London to Edinburgh\" or a postcode like SW1A 1AA.";
  return { text: locationUnavailable ? text + " Live location lookup is temporarily unavailable." : text, cards, engine: "rules-mock" };
}
