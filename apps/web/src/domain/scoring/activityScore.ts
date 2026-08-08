/**
 * Activity Score (0–100)
 *
 * Transparent, non-scientific heuristic. NOT a productivity score.
 *
 * Formula:
 *   volumeScore      = min(40, eventCount * 2)           // up to 40 pts
 *   activeDayScore   = min(30, activeDays * 5)           // up to 30 pts
 *   consistencyScore = min(20, (activeDays / periodDays) * 20)  // up to 20 pts
 *   diversityScore   = min(10, uniqueCategories * 3)     // up to 10 pts
 *   total            = clamp(0, 100, sum)
 *
 * Higher event volume, more active days, consistency across the period,
 * and category diversity all contribute. GitHub commits are events, not hours.
 */

export interface ScoreInput {
  eventCount: number;
  activeDays: number;
  periodDays: number;
  uniqueCategories: number;
}

export function computeActivityScore(input: ScoreInput): number {
  const { eventCount, activeDays, periodDays, uniqueCategories } = input;

  const volumeScore = Math.min(40, eventCount * 2);
  const activeDayScore = Math.min(30, activeDays * 5);
  const consistency =
    periodDays > 0 ? (activeDays / periodDays) * 20 : 0;
  const consistencyScore = Math.min(20, consistency);
  const diversityScore = Math.min(10, uniqueCategories * 3);

  const total =
    volumeScore + activeDayScore + consistencyScore + diversityScore;

  return Math.max(0, Math.min(100, Math.round(total)));
}

/** Score for a single day based on that day's events. */
export function computeDailyActivityScore(
  eventCount: number,
  uniqueCategories: number,
  uniqueSources: number
): number {
  // Daily formula: volume + diversity + multi-source bonus
  const volume = Math.min(60, eventCount * 6);
  const diversity = Math.min(25, uniqueCategories * 8);
  const multiSource = Math.min(15, uniqueSources * 8);
  return Math.max(0, Math.min(100, Math.round(volume + diversity + multiSource)));
}
