import type { Match } from '../domain/schema.ts';

export interface GoalEvent {
  readonly matchId: string;
  readonly minute: number;
  readonly side: 'home' | 'away';
}

export const FULL_TIME = 90;

/** Small deterministic PRNG seeded from a string, so a replay is the same every time (testable, reproducible). */
function seeded(text: string): () => number {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Simulated goals for one scheduled match (the "live" feed of this fictional league). */
export function scriptGoals(match: Match): GoalEvent[] {
  const rand = seeded(match.id);
  const goals: GoalEvent[] = [];
  const count = Math.floor(rand() * 5);
  for (let i = 0; i < count; i += 1) {
    goals.push({ matchId: match.id, minute: 1 + Math.floor(rand() * FULL_TIME), side: rand() < 0.5 ? 'home' : 'away' });
  }
  return goals.sort((a, b) => a.minute - b.minute);
}

export function scoreAt(goals: readonly GoalEvent[], matchId: string, minute: number): [number, number] {
  let home = 0;
  let away = 0;
  for (const goal of goals) {
    if (goal.matchId !== matchId || goal.minute > minute) continue;
    if (goal.side === 'home') home += 1;
    else away += 1;
  }
  return [home, away];
}

/** The scheduled matches marked full time with their simulated scores. Pure: returns a new array. */
export function applyFullTime(matches: readonly Match[], goals: readonly GoalEvent[], matchday: number): Match[] {
  return matches.map((m) => {
    if (m.matchday !== matchday || m.status !== 'SCHEDULED') return m;
    const [homeGoals, awayGoals] = scoreAt(goals, m.id, FULL_TIME);
    return { ...m, status: 'FT', homeGoals, awayGoals };
  });
}
