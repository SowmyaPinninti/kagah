import { describe, it, expect } from "vitest";
import { calculateBudget, validateAccommodation } from "./budget";

describe("calculateBudget", () => {
  it("2 people, 2 nights: 1 room × 2 × £110 + 3 days food/activities", () => {
    const b = calculateBudget({ startDate: "2026-06-01", endDate: "2026-06-03", travellers: 2, budgetGBP: 500 });
    expect(b.accommodation).toBe(220);
    expect(b.total).toBe(220 + 3 * 2 * 45 + 3 * 2 * 20);
    expect(b.withinBudget).toBe(false);
  });
});

import { validateTripDates } from "./budget";
import { generateItinerary } from "./itinerary";
describe("budget scaling", () => {
  it("5 people, 4 nights → 3 rooms", () => {
    const b = calculateBudget({ startDate: "2026-06-01", endDate: "2026-06-05", travellers: 5, budgetGBP: 5000 });
    expect(b.accommodation).toBe(4 * 3 * 110);
    expect(b.food).toBe(5 * 5 * 45);
    expect(b.activities).toBe(5 * 5 * 20);
  });
  it("solo, 1 night", () => {
    const b = calculateBudget({ startDate: "2026-06-01", endDate: "2026-06-02", travellers: 1, budgetGBP: 100 });
    expect(b.total).toBe(110 + 2 * 45 + 2 * 20);
  });
});
describe("validateTripDates", () => {
  it("rejects end before start", () => expect(validateTripDates("2026-06-05", "2026-06-01")).not.toBeNull());
  it("rejects same-day", () => expect(validateTripDates("2026-06-01", "2026-06-01")).not.toBeNull());
  it("rejects empty", () => expect(validateTripDates("", "")).not.toBeNull());
  it("rejects over 30 nights", () => expect(validateTripDates("2026-06-01", "2026-07-15")).not.toBeNull());
  it("accepts 3 nights", () => expect(validateTripDates("2026-06-01", "2026-06-04")).toBeNull());
});
describe("itinerary", () => {
  it("one day per date, in order, travel first", () => {
    const it2 = generateItinerary({ destination: "York", origin: "London", startDate: "2026-06-01", endDate: "2026-06-04", travellers: 2, budgetGBP: 800, interests: ["heritage"] });
    expect(it2.days.map((d) => d.date)).toEqual(["2026-06-01", "2026-06-02", "2026-06-03", "2026-06-04"]);
    expect(it2.days[0]?.items[0]?.kind).toBe("travel");
  });
});

// Booking validation is shared with the accommodation link.
it("rejects impossible dates, reversed stays and out-of-range guests",()=>{
  expect(validateTripDates("2027-02-30","2027-03-05")).not.toBeNull();
  expect(validateAccommodation("2027-02-30","2027-03-05","2")).not.toBeNull();
  expect(validateAccommodation("2027-02-03","2027-02-01","2")).not.toBeNull();
  expect(validateAccommodation("","","0")).not.toBeNull();
  expect(validateAccommodation("","","13")).not.toBeNull();
  expect(validateAccommodation("2027-02-01","2027-02-03","2")).toBeNull();
  expect(validateAccommodation("","","2")).toBeNull();
});
