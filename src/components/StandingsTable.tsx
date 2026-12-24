import { useId } from 'react';
import type { TableRow } from '../domain/engine.ts';
import styles from './Dashboard.module.css';

interface StandingsTableProps {
  readonly table: readonly TableRow[];
  readonly deltas: ReadonlyMap<string, number>;
  readonly focusClubId: string;
  readonly relegationSpots: number;
  readonly matchday: number;
  readonly matchdays: readonly number[];
  readonly onMatchday: (matchday: number) => void;
}

function Delta({ value }: { readonly value: number }) {
  if (value === 0) return <span aria-label="no change">–</span>;
  const up = value > 0;
  return (
    <span className={up ? styles.up : styles.down} aria-label={`${up ? 'up' : 'down'} ${Math.abs(value)} ${Math.abs(value) === 1 ? 'place' : 'places'}`}>
      {up ? '▲' : '▼'}
      {Math.abs(value)}
    </span>
  );
}

export function StandingsTable({ table, deltas, focusClubId, relegationSpots, matchday, matchdays, onMatchday }: StandingsTableProps) {
  const selectId = useId();
  const firstRelegated = table.length - relegationSpots + 1;
  return (
    <section className={styles.card} aria-labelledby="table-title">
      <div className={styles.cardHeader}>
        <h2 id="table-title" className={styles.cardTitle}>
          League table
        </h2>
        <label htmlFor={selectId} className={styles.selectLabel}>
          After matchday
          <select id={selectId} value={matchday} onChange={(e) => onMatchday(Number(e.target.value))}>
            {matchdays.map((md) => (
              <option key={md} value={md}>
                {md}
              </option>
            ))}
          </select>
        </label>
      </div>
      {/* Focusable so keyboard users can scroll the table on narrow screens (axe: scrollable-region-focusable). */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must be reachable by keyboard */}
      <div className={styles.tableScroll} role="region" aria-label="Standings table, scrollable" tabIndex={0}>
        <table className={styles.table}>
          <caption className={styles.srOnly}>
            Standings after matchday {matchday}. The bottom {relegationSpots} places are relegated.
          </caption>
          <thead>
            <tr>
              <th scope="col">Pos</th>
              <th scope="col">Club</th>
              <th scope="col">
                <abbr title="Played">P</abbr>
              </th>
              <th scope="col" className={styles.optional}>
                <abbr title="Won">W</abbr>
              </th>
              <th scope="col" className={styles.optional}>
                <abbr title="Drawn">D</abbr>
              </th>
              <th scope="col" className={styles.optional}>
                <abbr title="Lost">L</abbr>
              </th>
              <th scope="col">
                <abbr title="Goal difference">GD</abbr>
              </th>
              <th scope="col">
                <abbr title="Points">Pts</abbr>
              </th>
              <th scope="col">Change</th>
            </tr>
          </thead>
          <tbody>
            {table.map((row) => {
              const focus = row.club.id === focusClubId;
              const relegated = row.position >= firstRelegated;
              return (
                <tr key={row.club.id} className={focus ? styles.focusRow : relegated ? styles.dropRow : undefined} data-club={row.club.id}>
                  <td>{row.position}</td>
                  <th scope="row">
                    {row.club.name}
                    {focus && <span className={styles.tag}>tracked</span>}
                    {relegated && <span className={styles.srOnly}> (relegation zone)</span>}
                  </th>
                  <td>{row.played}</td>
                  <td className={styles.optional}>{row.won}</td>
                  <td className={styles.optional}>{row.drawn}</td>
                  <td className={styles.optional}>{row.lost}</td>
                  <td>{row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}</td>
                  <td>
                    <strong>{row.points}</strong>
                  </td>
                  <td>
                    <Delta value={deltas.get(row.club.id) ?? 0} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className={styles.legend}>
        <span className={styles.dropSwatch} aria-hidden="true" /> Relegation zone (bottom {relegationSpots}) · Change = places since the previous
        matchday
      </p>
    </section>
  );
}
