import { useMemo, useState } from 'react';
import { form, gapToSafety, latestPlayedMatchday, losingStreak, positionOf, standings } from '../domain/engine.ts';
import type { Season } from '../domain/schema.ts';
import { applyFullTime, type GoalEvent } from '../live/replay.ts';
import { useLiveReplay } from '../live/useLiveReplay.ts';
import styles from './Dashboard.module.css';
import { FanStories } from './FanStories.tsx';
import { LiveMatchday } from './LiveMatchday.tsx';
import { StandingsTable } from './StandingsTable.tsx';
import { StreakCard } from './StreakCard.tsx';

/** All derived numbers come from the pure engine; this component only holds the match list and the selected matchday. */
export function Dashboard({ season }: { readonly season: Season }) {
  const [matches, setMatches] = useState(season.matches);
  const latest = latestPlayedMatchday(matches);
  // null = follow the latest matchday; a number = the user picked one.
  const [picked, setPicked] = useState<number | null>(null);
  const matchday = picked ?? latest;

  const clubs = useMemo(() => new Map(season.clubs.map((c) => [c.id, c])), [season.clubs]);
  const focus = clubs.get(season.focusClubId);

  // The replayed fixtures come from the loaded season, so they stay on screen after full time.
  const nextMatchday = latestPlayedMatchday(season.matches) + 1;
  const fixtures = useMemo(
    () => season.matches.filter((m) => m.matchday === nextMatchday && m.status === 'SCHEDULED').toSorted((a, b) => a.kickoff.localeCompare(b.kickoff)),
    [season.matches, nextMatchday],
  );
  const replay = useLiveReplay(fixtures, (goals: GoalEvent[]) => {
    setMatches((current) => applyFullTime(current, goals, nextMatchday));
    setPicked(null);
  });

  const table = useMemo(() => standings(season.clubs, matches, matchday), [season.clubs, matches, matchday]);
  const deltas = useMemo(() => {
    if (matchday <= 1) return new Map<string, number>();
    const before = standings(season.clubs, matches, matchday - 1);
    return new Map(table.map((row) => [row.club.id, positionOf(before, row.club.id) - row.position]));
  }, [season.clubs, matches, matchday, table]);

  if (!focus) return null;
  const streak = losingStreak(matches, focus.id, matchday);
  const matchdays = Array.from({ length: latest }, (_, i) => latest - i);

  return (
    <div className={styles.grid}>
      <StreakCard
        club={focus}
        streak={streak}
        form={form(matches, focus.id, 5, matchday)}
        position={positionOf(table, focus.id)}
        clubCount={table.length}
        gapToSafety={gapToSafety(table, focus.id, season.relegationSpots)}
      />
      <StandingsTable
        table={table}
        deltas={deltas}
        focusClubId={focus.id}
        relegationSpots={season.relegationSpots}
        matchday={matchday}
        matchdays={matchdays}
        onMatchday={setPicked}
      />
      {fixtures.length > 0 && (
        <LiveMatchday
          matchday={nextMatchday}
          matches={fixtures}
          clubs={clubs}
          goals={replay.goals}
          state={replay.state}
          minute={replay.minute}
          focusClubId={focus.id}
          onStart={replay.start}
        />
      )}
      <FanStories reactions={season.reactions.filter((r) => r.matchday <= matchday)} />
    </div>
  );
}
