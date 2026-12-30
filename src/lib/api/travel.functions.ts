import { STAY_RADII_KM } from "@/services/accommodation";
import { discoverTripPlaces } from "@/services/trip-discovery";
import { discoverEvents } from "@/services/events";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { discoverFood } from "@/services/food-discovery";
import { findPlacePhoto } from "@/services/place-photos";
import { runAiAgent } from "@/services/ai-agent";
import { lookupLocation } from "@/services/location";
import { findNearbyAttractions } from "@/services/attractions";
import { generateItinerary } from "@/services/itinerary";
import { getRoadRoute } from "@/services/road-route";
import { searchTransport } from "@/services/transport";
import { validateTripDates } from "@/services/budget";

export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ message: z.string().min(1).max(1000) }).parse(i))
  .handler(async ({ data }) => runAiAgent(data.message, (globalThis as {process?:{env?:Record<string,string|undefined>}}).process?.env ?? {}));

export const locate = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ query: z.string().trim().min(2).max(100) }).parse(i))
  .handler(async ({ data }) => lookupLocation(data.query));

const AttractionCat = z.enum(["heritage", "nature", "museums", "coast", "family", "nightlife"]);
export const nearbyAttractions = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({
    lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180),
    categories: z.array(AttractionCat).max(6).default([]), exploreCategory: z.union([AttractionCat,z.literal("markets")]).optional(), radiusMiles: z.union([z.literal(1),z.literal(2),z.literal(5),z.literal(10),z.literal(25),z.literal(50)]).optional(),
  }).parse(i))
  .handler(async ({ data }) => findNearbyAttractions(data.lat, data.lng, data.categories, data.radiusMiles === undefined ? undefined : data.radiusMiles * 1.609344, data.radiusMiles !== undefined, data.exploreCategory));

const Cat = AttractionCat;
export const planTrip = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({
    destination: z.string().min(1), origin: z.string().optional(), startDate: z.string(), endDate: z.string(),
    travellers: z.number().int().min(1).max(12), budgetGBP: z.number().min(0), interests: z.array(Cat),
  }).refine((d) => validateTripDates(d.startDate, d.endDate) === null, { message: "Invalid dates" }).parse(i))
  .handler(async ({ data }) => {
    const { origin, ...rest } = data;
    const req = origin ? { ...rest, origin } : rest;
    const transport = origin ? searchTransport(origin, data.destination) : null;
    const fare = transport?.data.find((t) => t.mode === "train")?.fareGBP ?? 0;
    return { source: "mock" as const, itinerary: generateItinerary(req, fare), transport: transport?.data ?? [] };
  });

export const compareTransport = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({
    from: z.string().trim().min(2).max(100),
    to: z.string().trim().min(2).max(100),
  }).parse(i))
  .handler(async ({ data }) => {
    const [origin, destination] = await Promise.all([lookupLocation(data.from), lookupLocation(data.to)]);
    if (!origin.data || !destination.data) throw new Error("Could not find both locations. Try UK towns, cities or full postcodes.");
    if (origin.data.lat === destination.data.lat && origin.data.lng === destination.data.lng) {
      throw new Error("Choose different starting and destination locations.");
    }
    try {
      const road = await getRoadRoute(origin.data, destination.data);
      return { from: origin.data, to: destination.data, road, roadError: null };
    } catch {
      return { from: origin.data, to: destination.data, road: null, roadError: "Road routing is temporarily unavailable. You can still check the travel providers below." };
    }
  });

const FoodCat = z.enum(["all", "indian", "british", "world", "dessert", "gelato", "waffles"]);
export const nearbyFood = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), category: FoodCat, radiusMiles: z.union([z.literal(1), z.literal(3), z.literal(5), z.literal(10), z.literal(20)]).default(5) }).parse(i))
  .handler(async ({ data }) => discoverFood(data.lat, data.lng, data.category, data.radiusMiles));

export const loadPlacePhoto = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({
    title: z.string().min(1).max(250), pageId: z.number().int().positive().optional(),
    lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional(), dish: z.boolean().default(false), excludeUrl: z.string().url().max(2048).optional(), refresh: z.boolean().optional(),
  }).parse(i))
  .handler(async ({ data }) => findPlacePhoto(data));

export const nearbyTripPlaces = createServerFn({method:"POST"})
  .inputValidator((i:unknown)=>z.object({lat:z.number().min(-90).max(90),lng:z.number().min(-180).max(180),kind:z.enum(["stays","shopping","events"]),radiusKm:z.number().refine(n=>[2,5,10,20,...STAY_RADII_KM].includes(n)).default(5)}).parse(i))
  .handler(async ({data})=>discoverTripPlaces(data.lat,data.lng,data.kind,data.radiusKm));

export const upcomingEvents = createServerFn({method:"POST"})
  .inputValidator((i:unknown)=>z.object({city:z.string().trim().min(2).max(100),keyword:z.string().trim().max(100),nearby:z.object({lat:z.number().min(-90).max(90),lng:z.number().min(-180).max(180),radiusMiles:z.number().min(1).max(50)}).optional()}).parse(i))
  .handler(async ({data})=>discoverEvents(data.city,data.keyword,(globalThis as {process?:{env?:Record<string,string|undefined>}}).process?.env?.["TICKETMASTER_API_KEY"],data.nearby));
