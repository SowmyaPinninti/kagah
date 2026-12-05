import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { runAgent } from "@/services/agent";
import { lookupLocation } from "@/services/location";
import { generateItinerary } from "@/services/itinerary";
import { searchTransport } from "@/services/transport";
import { validateTripDates } from "@/services/budget";

/** Backend boundary: the UI only calls these. Future LLM/API keys are read from process.env inside handlers. */
export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ message: z.string().min(1).max(1000) }).parse(i))
  .handler(async ({ data }) => runAgent(data.message));

export const locate = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ query: z.string().min(1).max(100) }).parse(i))
  .handler(async ({ data }) => lookupLocation(data.query));

const Cat = z.enum(["heritage", "nature", "museums", "coast", "family", "nightlife"]);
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
