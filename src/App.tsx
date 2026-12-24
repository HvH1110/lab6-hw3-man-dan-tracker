import { Dashboard } from './components/Dashboard.tsx';
import styles from './components/Dashboard.module.css';
import { useSeason } from './data/season.ts';

export function App({ fetchImpl }: { readonly fetchImpl?: typeof fetch }) {
  const { view, retry } = useSeason(fetchImpl);
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Man Dan FC Crisis Tracker</h1>
        <p className={styles.subtitle}>
          {view.status === 'READY' ? `${view.season.league} · ${view.season.season}` : 'Fictional league'} · losing streak, relegation table and fan
          reactions
        </p>
      </header>
      {view.status === 'LOADING' && (
        <section className={`${styles.card} ${styles.panel}`} aria-busy="true" aria-label="Loading league data">
          <p className={styles.hint}>Loading league data…</p>
        </section>
      )}
      {view.status === 'ERROR' && (
        <section className={`${styles.card} ${styles.error}`} role="alert">
          <p>{view.error}</p>
          <button type="button" className={styles.primary} onClick={retry}>
            Try again
          </button>
        </section>
      )}
      {view.status === 'READY' && <Dashboard season={view.season} />}
    </main>
  );
}
