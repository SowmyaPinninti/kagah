import { describe, it, expect } from "vitest";
import { calculateBudget } from "./budget";

describe("calculateBudget", () => {
  it("2 people, 2 nights: 1 room × 2 × £110 + 3 days food/activities", () => {
    const b = calculateBudget({ startDate: "2026-06-01", endDate: "2026-06-03", travellers: 2, budgetGBP: 500 });
    expect(b.accommodation).toBe(220);
    expect(b.total).toBe(220 + 3 * 2 * 45 + 3 * 2 * 20);
    expect(b.withinBudget).toBe(false);
  });
});
