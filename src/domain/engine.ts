import type { Club, Match } from './schema.ts';

export type Result = 'W' | 'D' | 'L';

export interface TableRow {
  readonly position: number;
  readonly club: Club;
  readonly played: number;
  readonly won: number;
  readonly drawn: number;
  readonly lost: number;
  readonly goalsFor: number;
  readonly goalsAgainst: number;
  readonly goalDifference: number;
  readonly points: number;
}

export interface Streak {
  /** Consecutive league defeats up to the latest played match. */
  readonly current: number;
  /** id of the first match of the current streak, null when there is none. */
  readonly startedWith: string | null;
  readonly longest: number;
}

const isPlayed = (m: Match): m is Match & { homeGoals: number; awayGoals: number } =>
  m.status === 'FT' && m.homeGoals !== null && m.awayGoals !== null;

/**
 * Full-time matches up to (and including) `uptoMatchday`, in kick-off order. Postponed and scheduled matches are
 * ignored, and the input order is never trusted (data files are not sorted).
 */
export function playedMatches(matches: readonly Match[], uptoMatchday = Number.POSITIVE_INFINITY) {
  return matches
    .filter(isPlayed)
    .filter((m) => m.matchday <= uptoMatchday)
    .toSorted((a, b) => a.kickoff.localeCompare(b.kickoff) || a.id.localeCompare(b.id));
}

export function resultFor(match: Match, clubId: string): Result | null {
  if (!isPlayed(match) || (match.homeId !== clubId && match.awayId !== clubId)) return null;
  const [own, other] = match.homeId === clubId ? [match.homeGoals, match.awayGoals] : [match.awayGoals, match.homeGoals];
  return own > other ? 'W' : own === other ? 'D' : 'L';
}

export function teamResults(matches: readonly Match[], clubId: string, uptoMatchday?: number) {
  return playedMatches(matches, uptoMatchday)
    .map((match) => ({ match, result: resultFor(match, clubId) }))
    .filter((r): r is { match: Match & { homeGoals: number; awayGoals: number }; result: Result } => r.result !== null);
}

/** A draw or a win ends a losing streak; postponed matches neither extend nor break it. */
export function losingStreak(matches: readonly Match[], clubId: string, uptoMatchday?: number): Streak {
  let current = 0;
  let longest = 0;
  let startedWith: string | null = null;
  for (const { match, result } of teamResults(matches, clubId, uptoMatchday)) {
    if (result === 'L') {
      if (current === 0) startedWith = match.id;
      current += 1;
      longest = Math.max(longest, current);
    } else {
      current = 0;
      startedWith = null;
    }
  }
  return { current, startedWith, longest };
}

/** Last `n` results, newest first. */
export function form(matches: readonly Match[], clubId: string, n = 5, uptoMatchday?: number): Result[] {
  return teamResults(matches, clubId, uptoMatchday)
    .map((r) => r.result)
    .slice(-n)
    .reverse();
}

/** League table: points, then goal difference, then goals scored, then name (stable and deterministic). */
export function standings(clubs: readonly Club[], matches: readonly Match[], uptoMatchday?: number): TableRow[] {
  const rows = new Map(
    clubs.map((club) => [club.id, { club, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0 }]),
  );
  for (const match of playedMatches(matches, uptoMatchday)) {
    const home = rows.get(match.homeId);
    const away = rows.get(match.awayId);
    if (!home || !away) continue;
    home.played += 1;
    away.played += 1;
    home.goalsFor += match.homeGoals;
    home.goalsAgainst += match.awayGoals;
    away.goalsFor += match.awayGoals;
    away.goalsAgainst += match.homeGoals;
    if (match.homeGoals > match.awayGoals) {
      home.won += 1;
      away.lost += 1;
    } else if (match.homeGoals < match.awayGoals) {
      away.won += 1;
      home.lost += 1;
    } else {
      home.drawn += 1;
      away.drawn += 1;
    }
  }
  return [...rows.values()]
    .map((r) => ({ ...r, goalDifference: r.goalsFor - r.goalsAgainst, points: r.won * 3 + r.drawn }))
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        b.goalsFor - a.goalsFor ||
        a.club.name.localeCompare(b.club.name),
    )
    .map((r, index) => ({ ...r, position: index + 1 }));
}

export const positionOf = (table: readonly TableRow[], clubId: string): number =>
  table.find((r) => r.club.id === clubId)?.position ?? Number.NaN;

/** Places gained (+) or lost (−) on `matchday` compared with the table after the previous matchday. */
export function positionDelta(clubs: readonly Club[], matches: readonly Match[], clubId: string, matchday: number): number {
  if (matchday <= 1) return 0;
  return positionOf(standings(clubs, matches, matchday - 1), clubId) - positionOf(standings(clubs, matches, matchday), clubId);
}

export const latestPlayedMatchday = (matches: readonly Match[]): number =>
  playedMatches(matches).reduce((max, m) => Math.max(max, m.matchday), 0);

/** Points needed to reach the first place outside the relegation zone (0 when already safe). */
export function gapToSafety(table: readonly TableRow[], clubId: string, relegationSpots: number): number {
  const safe = table[table.length - relegationSpots - 1];
  const row = table.find((r) => r.club.id === clubId);
  if (!safe || !row || row.position <= safe.position) return 0;
  return safe.points - row.points;
}
