import type { BudgetBreakdown } from "./types";

export const MAX_TRIP_NIGHTS = 30;
/** Returns an error message, or null when the dates are usable. */
export function validateTripDates(start: string, end: string): string | null {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(start) || !re.test(end) || isNaN(Date.parse(start)) || isNaN(Date.parse(end))) return "Please choose valid start and end dates.";
  const nights = Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000);
  if (nights < 1) return "End date must be at least one day after the start date.";
  if (nights > MAX_TRIP_NIGHTS) return `Trips can be up to ${MAX_TRIP_NIGHTS} nights.`;
  return null;
}

/** ILLUSTRATIVE assumptions, not verified market prices. Daily per-person assumptions (GBP). Pure maths — deterministic, no external data. */
export const BUDGET_ASSUMPTIONS = { accommodationPerNightPerRoom: 110, foodPerPersonPerDay: 45, activitiesPerPersonPerDay: 20 };

export function nightsBetween(start: string, end: string): number {
  const ms = new Date(end).getTime() - new Date(start).getTime();
  return Math.max(1, Math.round(ms / 86_400_000));
}

export function calculateBudget(i: { startDate: string; endDate: string; travellers: number; budgetGBP: number; transportPerPersonGBP?: number }): BudgetBreakdown {
  const nights = nightsBetween(i.startDate, i.endDate);
  const days = nights + 1;
  const rooms = Math.ceil(i.travellers / 2);
  const a = BUDGET_ASSUMPTIONS;
  const accommodation = nights * rooms * a.accommodationPerNightPerRoom;
  const food = days * i.travellers * a.foodPerPersonPerDay;
  const activities = days * i.travellers * a.activitiesPerPersonPerDay;
  const transport = (i.transportPerPersonGBP ?? 0) * i.travellers * 2;
  const total = accommodation + food + activities + transport;
  return { nights, accommodation, food, activities, transport, total, budget: i.budgetGBP, remaining: i.budgetGBP - total, withinBudget: total <= i.budgetGBP };
}
