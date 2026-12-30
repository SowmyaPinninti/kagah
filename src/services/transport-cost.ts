export function estimateFuelCost(distanceKm: number, litresPer100Km: number, poundsPerLitre: number): number {
  if (![distanceKm, litresPer100Km, poundsPerLitre].every((n) => Number.isFinite(n) && n >= 0)) {
    throw new Error("Enter valid, non-negative fuel assumptions.");
  }
  return Math.round(distanceKm / 100 * litresPer100Km * poundsPerLitre * 100) / 100;
}
