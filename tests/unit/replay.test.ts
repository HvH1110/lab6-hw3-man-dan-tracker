import { applyFullTime, FULL_TIME, scoreAt, scriptGoals } from '../../src/live/replay.ts';
import { season } from './fixtures.ts';

const scheduled = season.matches.filter((m) => m.status === 'SCHEDULED');

describe('live replay script', () => {
  it('is deterministic per match and stays inside 90 minutes', () => {
    for (const match of scheduled) {
      const goals = scriptGoals(match);
      expect(scriptGoals(match)).toEqual(goals);
      expect(goals.every((g) => g.minute >= 1 && g.minute <= FULL_TIME && g.matchId === match.id)).toBe(true);
      expect(goals.map((g) => g.minute)).toEqual(goals.map((g) => g.minute).toSorted((a, b) => a - b));
    }
  });

  it('counts the score at a given minute', () => {
    const goals = [
      { matchId: 'a', minute: 10, side: 'home' as const },
      { matchId: 'a', minute: 50, side: 'away' as const },
      { matchId: 'b', minute: 5, side: 'home' as const },
    ];
    expect(scoreAt(goals, 'a', 0)).toEqual([0, 0]);
    expect(scoreAt(goals, 'a', 10)).toEqual([1, 0]);
    expect(scoreAt(goals, 'a', 90)).toEqual([1, 1]);
  });

  it('marks only that matchday’s scheduled matches full time, without mutating the input', () => {
    const md = scheduled[0]?.matchday ?? 0;
    const goals = scheduled.flatMap(scriptGoals);
    const before = structuredClone(season.matches);
    const after = applyFullTime(season.matches, goals, md);
    expect(season.matches).toEqual(before);
    for (const [i, m] of after.entries()) {
      const original = season.matches[i];
      if (original?.matchday === md && original.status === 'SCHEDULED') {
        expect(m).toMatchObject({ status: 'FT', homeGoals: scoreAt(goals, m.id, FULL_TIME)[0], awayGoals: scoreAt(goals, m.id, FULL_TIME)[1] });
      } else {
        expect(m).toBe(original);
      }
    }
  });
});
