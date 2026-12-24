/**
 * Deterministic generator for the fictional league in public/data/season.json:  npm run data
 * 12 clubs, a round-robin schedule (circle method), matchdays 1-10 played, matchday 11 scheduled.
 * Man Dan FC's results are scripted (a losing streak with a postponed match inside it); everyone else is drawn
 * from a seeded PRNG. The generator searches seeds until Man Dan FC is exactly second from bottom.
 * The match array is deliberately shuffled: consumers must sort by kick-off time.
 */
import { writeFileSync } from 'node:fs';
import { latestPlayedMatchday, losingStreak, positionOf, standings } from '../src/domain/engine.ts';
import { SeasonSchema, type Club, type FanReaction, type Match } from '../src/domain/schema.ts';

const CLUBS: Club[] = [
  { id: 'man-dan', name: 'Man Dan FC', short: 'MDF' },
  { id: 'saigon-rovers', name: 'Saigon Rovers', short: 'SGR' },
  { id: 'hanoi-harbour', name: 'Hanoi Harbour', short: 'HNH' },
  { id: 'da-nang-dolphins', name: 'Da Nang Dolphins', short: 'DND' },
  { id: 'hue-imperials', name: 'Hue Imperials', short: 'HUE' },
  { id: 'mekong-united', name: 'Mekong United', short: 'MKU' },
  { id: 'hai-phong-docks', name: 'Hai Phong Docks', short: 'HPD' },
  { id: 'can-tho-kites', name: 'Can Tho Kites', short: 'CTK' },
  { id: 'nha-trang-tides', name: 'Nha Trang Tides', short: 'NTT' },
  { id: 'vung-tau-lights', name: 'Vung Tau Lights', short: 'VTL' },
  { id: 'quy-nhon-comets', name: 'Quy Nhon Comets', short: 'QNC' },
  { id: 'da-lat-pines', name: 'Da Lat Pines', short: 'DLP' },
];
const FOCUS = 'man-dan';
const PLAYED = 10;
/** Man Dan FC per matchday: W, D, L, D, then defeats, with matchday 7 postponed in the middle of the streak. */
const FOCUS_SCRIPT: Record<number, 'W' | 'D' | 'L' | 'P'> = { 1: 'W', 2: 'D', 3: 'L', 4: 'D', 5: 'L', 6: 'L', 7: 'P', 8: 'L', 9: 'L', 10: 'L' };

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Circle method: n-1 rounds, every club plays every other once. */
function roundRobin(ids: string[]): [string, string][][] {
  const list = [...ids];
  const rounds: [string, string][][] = [];
  for (let r = 0; r < list.length - 1; r += 1) {
    const round: [string, string][] = [];
    for (let i = 0; i < list.length / 2; i += 1) {
      const a = list[i] as string;
      const b = list[list.length - 1 - i] as string;
      round.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(round);
    list.splice(1, 0, list.pop() as string);
  }
  return rounds;
}

function score(rand: () => number, outcome: 'W' | 'D' | 'L'): [number, number] {
  const winner = 1 + Math.floor(rand() * 3);
  const loser = Math.floor(rand() * winner);
  if (outcome === 'D') return [loser, loser];
  return outcome === 'W' ? [winner, loser] : [loser, winner];
}

function generate(seed: number) {
  const rand = mulberry32(seed);
  const matches: Match[] = [];
  roundRobin(CLUBS.map((c) => c.id)).forEach((round, index) => {
    const matchday = index + 1;
    round.forEach(([homeId, awayId], slot) => {
      const kickoff = new Date(Date.UTC(2026, 7, 1 + index * 7, 11 + slot * 2, slot % 2 === 0 ? 0 : 30)).toISOString();
      const id = `md${String(matchday).padStart(2, '0')}-${homeId}-${awayId}`;
      if (matchday > PLAYED) {
        matches.push({ id, matchday, kickoff, homeId, awayId, status: 'SCHEDULED', homeGoals: null, awayGoals: null });
        return;
      }
      const focusSide = homeId === FOCUS ? 'home' : awayId === FOCUS ? 'away' : null;
      const scripted = focusSide ? FOCUS_SCRIPT[matchday] : undefined;
      if (scripted === 'P') {
        matches.push({ id, matchday, kickoff, homeId, awayId, status: 'POSTPONED', homeGoals: null, awayGoals: null });
        return;
      }
      let homeOutcome: 'W' | 'D' | 'L';
      if (scripted) homeOutcome = focusSide === 'home' ? scripted : scripted === 'W' ? 'L' : scripted === 'L' ? 'W' : 'D';
      else {
        const x = rand();
        homeOutcome = x < 0.45 ? 'W' : x < 0.72 ? 'D' : 'L';
      }
      const [homeGoals, awayGoals] = score(rand, homeOutcome);
      matches.push({ id, matchday, kickoff, homeId, awayId, status: 'FT', homeGoals, awayGoals });
    });
  });
  // Shuffle the stored order (Fisher-Yates) so nobody can rely on array order.
  for (let i = matches.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [matches[i], matches[j]] = [matches[j] as Match, matches[i] as Match];
  }
  return matches;
}

const REACTIONS: Omit<FanReaction, 'postedAt'>[] = [
  { id: 'r1', matchday: 10, author: '@redwall_dan', mood: 'furious', text: 'Five league defeats in a row. Even the pitch looked tired.' },
  { id: 'r2', matchday: 10, author: '@tactics.tuan', mood: 'resigned', text: 'Second from bottom and the gap is growing. Back four needs a full reset.' },
  { id: 'r3', matchday: 10, author: '@hope_fc', mood: 'hopeful', text: 'Hard run of fixtures. Two home games next. We stay up, I believe it.' },
  { id: 'r4', matchday: 9, author: '@ultras_mdf', mood: 'gallows-humour', text: 'At least the postponed match was the one game we did not lose.' },
  { id: 'r5', matchday: 9, author: '@stats.linh', mood: 'resigned', text: 'Worst xG difference in the league over the last six games. It is not bad luck.' },
  { id: 'r6', matchday: 8, author: '@redwall_dan', mood: 'furious', text: 'Conceded twice in ten minutes again. Same mistakes every week.' },
  { id: 'r7', matchday: 5, author: '@hope_fc', mood: 'hopeful', text: 'One bad result. Unbeaten in four before this. No panic.' },
  { id: 'r8', matchday: 1, author: '@ultras_mdf', mood: 'hopeful', text: 'Opening day win. This is our season!' },
];

for (let seed = 1; seed < 10_000; seed += 1) {
  const matches = generate(seed);
  const table = standings(CLUBS, matches);
  if (positionOf(table, FOCUS) !== CLUBS.length - 1) continue;
  const last = table.at(-1);
  if (!last || last.points === table.at(-2)?.points) continue; // a clear bottom club
  const season = SeasonSchema.parse({
    league: 'V-Coast League (fictional)',
    season: '2026-27',
    focusClubId: FOCUS,
    relegationSpots: 2,
    clubs: CLUBS,
    matches,
    reactions: REACTIONS.map((r) => ({ ...r, postedAt: new Date(Date.UTC(2026, 7, 1 + (r.matchday - 1) * 7, 20)).toISOString() })),
  });
  writeFileSync('public/data/season.json', `${JSON.stringify(season, null, 2)}\n`);
  console.error(
    `seed ${seed}: Man Dan FC ${positionOf(table, FOCUS)}/${CLUBS.length}, losing streak ${losingStreak(matches, FOCUS).current}, latest matchday ${latestPlayedMatchday(matches)}`,
  );
  process.exit(0);
}
throw new Error('No seed puts Man Dan FC second from bottom');
