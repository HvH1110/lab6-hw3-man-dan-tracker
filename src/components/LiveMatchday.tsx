import type { Club, Match } from '../domain/schema.ts';
import { scoreAt, type GoalEvent } from '../live/replay.ts';
import type { ReplayState } from '../live/useLiveReplay.ts';
import styles from './Dashboard.module.css';

interface LiveMatchdayProps {
  readonly matchday: number;
  readonly matches: readonly Match[];
  readonly clubs: ReadonlyMap<string, Club>;
  readonly goals: readonly GoalEvent[];
  readonly state: ReplayState;
  readonly minute: number;
  readonly focusClubId: string;
  readonly onStart: () => void;
}

export function LiveMatchday({ matchday, matches, clubs, goals, state, minute, focusClubId, onStart }: LiveMatchdayProps) {
  const name = (id: string) => clubs.get(id)?.name ?? id;
  const latestGoal = goals.filter((g) => g.minute <= minute).at(-1);
  const announcement = (() => {
    if (state.status === 'FULL_TIME') return `Full time on matchday ${matchday}. The table and streak are updated.`;
    if (state.status !== 'LIVE' || !latestGoal) return '';
    const match = matches.find((m) => m.id === latestGoal.matchId);
    if (!match) return '';
    const [h, a] = scoreAt(goals, match.id, minute);
    return `${latestGoal.minute}': goal for ${name(latestGoal.side === 'home' ? match.homeId : match.awayId)}. ${name(match.homeId)} ${h}–${a} ${name(match.awayId)}.`;
  })();

  return (
    <section className={styles.card} aria-labelledby="live-title">
      <div className={styles.cardHeader}>
        <h2 id="live-title" className={styles.cardTitle}>
          Matchday {matchday} {state.status === 'LIVE' ? `· ${minute}'` : state.status === 'FULL_TIME' ? '· full time' : '· upcoming'}
        </h2>
        <button type="button" className={styles.primary} onClick={onStart} disabled={state.status !== 'IDLE'}>
          {state.status === 'IDLE' ? 'Replay matchday live' : state.status === 'LIVE' ? 'Live…' : 'Finished'}
        </button>
      </div>
      <p className={styles.hint}>Simulated live feed for the fictional league. Results update the table and the streak at full time.</p>
      <ul className={styles.fixtures}>
        {matches.map((match) => {
          const [h, a] = scoreAt(goals, match.id, state.status === 'IDLE' ? 0 : minute);
          const focus = match.homeId === focusClubId || match.awayId === focusClubId;
          return (
            <li key={match.id} className={focus ? styles.focusFixture : undefined}>
              <span>{name(match.homeId)}</span>
              <span className={styles.score}>{state.status === 'IDLE' ? 'vs' : `${h}–${a}`}</span>
              <span>{name(match.awayId)}</span>
            </li>
          );
        })}
      </ul>
      <p role="status" aria-live="polite" className={styles.liveStatus}>
        {announcement}
      </p>
    </section>
  );
}
