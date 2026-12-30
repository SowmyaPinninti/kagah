import type { BudgetBreakdown } from "./types";

export const MAX_TRIP_NIGHTS = 30;
export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time=Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === value;
}
export function validateAccommodation(checkin: string, checkout: string, guests: string): string | null {
  if (!/^\d+$/.test(guests) || Number(guests)<1 || Number(guests)>12) return "Choose 1 to 12 guests.";
  if (!checkin && !checkout) return null;
  if (!isCalendarDate(checkin) || !isCalendarDate(checkout)) return "Choose both valid check-in and check-out dates.";
  if (checkout<=checkin) return "Check-out must be after check-in.";
  return null;
}
/** Returns an error message, or null when the dates are usable. */
export function validateTripDates(start: string, end: string): string | null {
  if (!isCalendarDate(start) || !isCalendarDate(end)) return "Please choose valid start and end dates.";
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
