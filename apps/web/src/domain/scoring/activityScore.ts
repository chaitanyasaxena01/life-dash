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
 *   durationScore    = min(10, hours * 3)                // recorded duration only
 *   total            = clamp(0, 100, sum)
 *
 * Duration is a bonus when events include durationSeconds (manual / timed
 * sources). Missing duration is not a penalty. GitHub commits are events,
 * not hours, unless a duration was recorded.
 */

export interface ScoreInput {
  eventCount: number;
  activeDays: number;
  periodDays: number;
  uniqueCategories: number;
  totalDurationSeconds?: number;
}

export function computeDurationScore(totalDurationSeconds = 0): number {
  if (totalDurationSeconds <= 0) return 0;
  const hours = totalDurationSeconds / 3600;
  return Math.min(10, Math.round(hours * 3));
}

export function computeActivityScore(input: ScoreInput): number {
  const {
    eventCount,
    activeDays,
    periodDays,
    uniqueCategories,
    totalDurationSeconds = 0,
  } = input;

  const volumeScore = Math.min(40, eventCount * 2);
  const activeDayScore = Math.min(30, activeDays * 5);
  const consistency =
    periodDays > 0 ? (activeDays / periodDays) * 20 : 0;
  const consistencyScore = Math.min(20, consistency);
  const diversityScore = Math.min(10, uniqueCategories * 3);
  const durationScore = computeDurationScore(totalDurationSeconds);

  const total =
    volumeScore +
    activeDayScore +
    consistencyScore +
    diversityScore +
    durationScore;

  return Math.max(0, Math.min(100, Math.round(total)));
}

/** Score for a single day based on that day's events. */
export function computeDailyActivityScore(
  eventCount: number,
  uniqueCategories: number,
  uniqueSources: number,
  totalDurationSeconds = 0
): number {
  const volume = Math.min(55, eventCount * 6);
  const diversity = Math.min(20, uniqueCategories * 8);
  const multiSource = Math.min(15, uniqueSources * 8);
  const duration = computeDurationScore(totalDurationSeconds);
  return Math.max(
    0,
    Math.min(100, Math.round(volume + diversity + multiSource + duration))
  );
}
