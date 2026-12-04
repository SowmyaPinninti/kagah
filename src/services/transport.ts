import type { Sourced, TransportOption } from "./types";

/** Rough sample estimates — not real timetables or fares. */
export function searchTransport(from: string, to: string): Sourced<TransportOption[]> {
  const seed = (from + to).length;
  const data: TransportOption[] = [
    { mode: "train", from, to, durationMin: 90 + seed * 7, fareGBP: 35 + seed * 2 },
    { mode: "coach", from, to, durationMin: 150 + seed * 9, fareGBP: 12 + seed },
    { mode: "car", from, to, durationMin: 120 + seed * 8, fareGBP: 20 + seed * 2 },
  ];
  return { source: "mock", provider: "sample estimates", data };
}
