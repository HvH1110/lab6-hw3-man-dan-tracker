import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportError } from '../monitoring/report.ts';
import styles from './Dashboard.module.css';

interface State {
  readonly failed: boolean;
}

/** Catches render errors, reports them (Sentry when configured) and shows a recoverable fallback. */
export class ErrorBoundary extends Component<{ readonly children: ReactNode }, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    reportError(error, info.componentStack ?? undefined);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className={styles.page}>
        <section className={`${styles.card} ${styles.error}`} role="alert">
          <h1 className={styles.cardTitle}>Something went wrong</h1>
          <p>The tracker hit an unexpected error. It has been reported.</p>
          <button type="button" className={styles.primary} onClick={() => this.setState({ failed: false })}>
            Try again
          </button>
        </section>
      </main>
    );
  }
}
