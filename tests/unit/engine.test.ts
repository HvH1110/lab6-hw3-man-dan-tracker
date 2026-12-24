import { readFileSync } from 'node:fs';
import {
  form,
  gapToSafety,
  latestPlayedMatchday,
  losingStreak,
  positionDelta,
  positionOf,
  resultFor,
  standings,
} from '../../src/domain/engine';
import { SeasonSchema, type Club, type Match } from '../../src/domain/schema';

const clubs: Club[] = [
  { id: 'man-dan', name: 'Man Dan FC', short: 'MDF' },
  { id: 'rovers', name: 'Saigon Rovers', short: 'SGR' },
  { id: 'harbour', name: 'Hanoi Harbour', short: 'HNH' },
  { id: 'pines', name: 'Da Lat Pines', short: 'DLP' },
];

let seq = 0;
function match(matchday: number, homeId: string, awayId: string, score: [number, number] | 'POSTPONED' | 'SCHEDULED', day = matchday): Match {
  seq += 1;
  const played = Array.isArray(score);
  return {
    id: `m${String(seq).padStart(3, '0')}`,
    matchday,
    kickoff: new Date(Date.UTC(2026, 7, day, 15)).toISOString(),
    homeId,
    awayId,
    status: played ? 'FT' : score,
    homeGoals: played ? score[0] : null,
    awayGoals: played ? score[1] : null,
  };
}

/** Bug-first regression tests for the streak edges listed in project-rules.md. */
describe('losingStreak', () => {
  it('counts consecutive defeats home and away', () => {
    const ms = [match(1, 'man-dan', 'rovers', [0, 1]), match(2, 'harbour', 'man-dan', [2, 0]), match(3, 'man-dan', 'pines', [1, 3])];
    expect(losingStreak(ms, 'man-dan')).toEqual({ current: 3, startedWith: ms[0]?.id, longest: 3 });
  });

  it('a draw ends the streak', () => {
    const ms = [match(1, 'man-dan', 'rovers', [0, 1]), match(2, 'man-dan', 'harbour', [1, 1]), match(3, 'pines', 'man-dan', [2, 1])];
    expect(losingStreak(ms, 'man-dan')).toMatchObject({ current: 1, longest: 1 });
  });

  it('a win ends the streak but the longest streak is remembered', () => {
    const ms = [match(1, 'man-dan', 'rovers', [0, 1]), match(2, 'man-dan', 'harbour', [0, 2]), match(3, 'man-dan', 'pines', [2, 0])];
    expect(losingStreak(ms, 'man-dan')).toEqual({ current: 0, startedWith: null, longest: 2 });
  });

  it('ignores postponed and scheduled matches (they neither extend nor break the streak)', () => {
    const ms = [
      match(1, 'man-dan', 'rovers', [0, 1]),
      match(2, 'man-dan', 'harbour', 'POSTPONED'),
      match(3, 'pines', 'man-dan', [3, 0]),
      match(4, 'man-dan', 'rovers', 'SCHEDULED'),
    ];
    expect(losingStreak(ms, 'man-dan').current).toBe(2);
  });

  it('orders by kick-off time, not array order', () => {
    const win = match(1, 'man-dan', 'rovers', [2, 0], 1);
    const lossA = match(2, 'man-dan', 'harbour', [0, 1], 8);
    const lossB = match(3, 'pines', 'man-dan', [1, 0], 15);
    expect(losingStreak([lossB, win, lossA], 'man-dan')).toMatchObject({ current: 2, startedWith: lossA.id });
    // the same three results with the win played LAST mean no current streak
    const lateWin = { ...win, kickoff: new Date(Date.UTC(2026, 7, 22, 15)).toISOString() };
    expect(losingStreak([lossA, lateWin, lossB], 'man-dan').current).toBe(0);
  });

  it('is zero for a club with no matches and respects uptoMatchday', () => {
    const ms = [match(1, 'man-dan', 'rovers', [0, 1]), match(2, 'man-dan', 'harbour', [0, 1])];
    expect(losingStreak([], 'man-dan')).toEqual({ current: 0, startedWith: null, longest: 0 });
    expect(losingStreak(ms, 'man-dan', 1).current).toBe(1);
  });
});

describe('resultFor and form', () => {
  it('reads results from the club’s side and ignores other clubs’ matches', () => {
    const m = match(1, 'harbour', 'man-dan', [1, 2]);
    expect(resultFor(m, 'man-dan')).toBe('W');
    expect(resultFor(m, 'harbour')).toBe('L');
    expect(resultFor(m, 'pines')).toBeNull();
    expect(resultFor(match(1, 'man-dan', 'pines', 'POSTPONED'), 'man-dan')).toBeNull();
  });

  it('returns the last n results newest first', () => {
    const ms = [match(1, 'man-dan', 'rovers', [2, 0]), match(2, 'man-dan', 'harbour', [1, 1]), match(3, 'man-dan', 'pines', [0, 1])];
    expect(form(ms, 'man-dan', 2)).toEqual(['L', 'D']);
  });
});

describe('standings', () => {
  it('awards 3/1/0 points and breaks ties by goal difference, goals scored, then name', () => {
    const ms = [
      match(1, 'harbour', 'rovers', [2, 0]), // harbour +2
      match(1, 'pines', 'man-dan', [3, 1]), // pines +2, scored 3
      match(2, 'man-dan', 'rovers', [1, 1]),
    ];
    const table = standings(clubs, ms);
    // man-dan and rovers: 1 pt, GD -2 each; man-dan scored 2 vs 1, so ranks higher
    expect(table.map((r) => r.club.id)).toEqual(['pines', 'harbour', 'man-dan', 'rovers']);
    expect(table[0]).toMatchObject({ points: 3, goalDifference: 2, goalsFor: 3, played: 1 });
    expect(table[3]).toMatchObject({ points: 1, played: 2, drawn: 1, lost: 1 });
  });

  it('orders fully tied clubs by name and numbers positions 1..n', () => {
    const table = standings(clubs, []);
    expect(table.map((r) => r.club.name)).toEqual(['Da Lat Pines', 'Hanoi Harbour', 'Man Dan FC', 'Saigon Rovers']);
    expect(table.map((r) => r.position)).toEqual([1, 2, 3, 4]);
  });

  it('computes the matchday position delta and the gap to safety', () => {
    const ms = [match(1, 'man-dan', 'rovers', [1, 0]), match(1, 'harbour', 'pines', [0, 0]), match(2, 'man-dan', 'harbour', [0, 3]), match(2, 'rovers', 'pines', [2, 0])];
    expect(positionOf(standings(clubs, ms, 1), 'man-dan')).toBe(1);
    // after md2: harbour 4, rovers 3 (GD 0), man-dan 3 (GD -2), pines 1 -> man-dan fell from 1st to 3rd
    expect(positionDelta(clubs, ms, 'man-dan', 2)).toBe(-2);
    const table = standings(clubs, ms);
    const pines = table.find((r) => r.club.id === 'pines');
    expect(pines?.position).toBe(4);
    expect(gapToSafety(table, 'pines', 1)).toBe(2); // 3rd (man-dan, 3 pts) is the first safe place
    expect(gapToSafety(table, 'pines', 2)).toBe(2); // 2nd (rovers, 3 pts)
    expect(gapToSafety(table, 'man-dan', 1)).toBe(0); // already safe
    expect(latestPlayedMatchday(ms)).toBe(2);
  });
});

describe('shipped season data', () => {
  const season = SeasonSchema.parse(JSON.parse(readFileSync('public/data/season.json', 'utf8')));
  const latest = latestPlayedMatchday(season.matches);
  const table = standings(season.clubs, season.matches);

  it('validates and has Man Dan FC second from bottom on a losing streak', () => {
    expect(season.focusClubId).toBe('man-dan');
    expect(positionOf(table, 'man-dan')).toBe(season.clubs.length - 1);
    expect(losingStreak(season.matches, 'man-dan').current).toBeGreaterThanOrEqual(5);
    expect(latest).toBe(10);
  });

  it('contains a postponed Man Dan match inside the streak and a scheduled next matchday', () => {
    expect(season.matches.some((m) => m.status === 'POSTPONED' && (m.homeId === 'man-dan' || m.awayId === 'man-dan'))).toBe(true);
    expect(season.matches.filter((m) => m.matchday === latest + 1).every((m) => m.status === 'SCHEDULED')).toBe(true);
  });

  it('is not stored in kick-off order (so the engine must sort)', () => {
    const kickoffs = season.matches.map((m) => m.kickoff);
    expect(kickoffs).not.toEqual(kickoffs.toSorted());
  });
});

describe('SeasonSchema', () => {
  it('rejects a score on a postponed match, an unknown club, and a club playing itself', () => {
    const base = { league: 'L', season: 'S', focusClubId: 'man-dan', relegationSpots: 1, clubs, reactions: [] };
    const bad = (m: Partial<Match>) => ({ ...base, matches: [{ ...match(1, 'man-dan', 'rovers', [1, 0]), ...m }] });
    expect(SeasonSchema.safeParse(bad({ status: 'POSTPONED' })).success).toBe(false);
    expect(SeasonSchema.safeParse(bad({ awayId: 'ghost' })).success).toBe(false);
    expect(SeasonSchema.safeParse(bad({ awayId: 'man-dan' })).success).toBe(false);
    expect(SeasonSchema.safeParse(bad({})).success).toBe(true);
  });
});
