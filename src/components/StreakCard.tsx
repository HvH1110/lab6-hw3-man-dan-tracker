import type { Result, Streak } from '../domain/engine.ts';
import type { Club } from '../domain/schema.ts';
import styles from './Dashboard.module.css';

const RESULT_WORD: Record<Result, string> = { W: 'Win', D: 'Draw', L: 'Loss' };

interface StreakCardProps {
  readonly club: Club;
  readonly streak: Streak;
  readonly form: readonly Result[];
  readonly position: number;
  readonly clubCount: number;
  readonly gapToSafety: number;
}

export function StreakCard({ club, streak, form, position, clubCount, gapToSafety }: StreakCardProps) {
  const fromBottom = clubCount - position + 1;
  return (
    <section className={styles.streak} aria-labelledby="streak-title">
      <h2 id="streak-title" className={styles.cardTitle}>
        {club.name} losing streak
      </h2>
      <p className={styles.bigNumber}>
        <strong data-testid="streak-count">{streak.current}</strong>
        <span> consecutive league {streak.current === 1 ? 'defeat' : 'defeats'}</span>
      </p>
      <dl className={styles.facts}>
        <div>
          <dt>League position</dt>
          <dd>
            {position} of {clubCount}
            {fromBottom === 2 && <span className={styles.alertBadge}>2nd from bottom</span>}
          </dd>
        </div>
        <div>
          <dt>Gap to safety</dt>
          <dd>{gapToSafety === 0 ? 'Out of the drop zone' : `${gapToSafety} ${gapToSafety === 1 ? 'point' : 'points'}`}</dd>
        </div>
        <div>
          <dt>Longest streak this season</dt>
          <dd>{streak.longest}</dd>
        </div>
      </dl>
      <h3 className={styles.subTitle}>Form (last {form.length}, newest first)</h3>
      <ol className={styles.form} aria-label="Recent form, newest first">
        {form.map((result, index) => (
          // The list is positional (newest first) and results repeat, so the index is the identity here.
          <li key={index} className={styles.pill} data-result={result}>
            <span aria-hidden="true">{result}</span>
            <span className={styles.srOnly}>{RESULT_WORD[result]}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
