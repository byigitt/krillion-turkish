import type { RoundResult } from "./storage.ts";
import { MISS_EMOJI, TIER_BY_ID, depthMeters, formatMeters, verdict } from "./scoring.ts";

export function shareText(dive: number, results: readonly RoundResult[], url: string): string {
  const score = results.reduce((sum, r) => sum + r.points, 0);
  const grid = results.map((r) => (r.tier ? TIER_BY_ID[r.tier].emoji : MISS_EMOJI)).join("");
  return [
    `Hamsilyon #${dive} 🐟`,
    grid,
    `${score} puan · ${formatMeters(depthMeters(score))}`,
    verdict(score),
    url,
  ].join("\n");
}
