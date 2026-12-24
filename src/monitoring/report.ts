/** Where errors and metrics go. Until a reporter is installed (Sentry loads lazily, or never without a DSN),
 *  metrics wait in a small bounded queue and errors go to the console. */
export interface MetricOptions {
  readonly unit?: string;
  readonly attributes?: Readonly<Record<string, string | number | boolean>>;
}

export interface Reporter {
  captureException(error: unknown, componentStack?: string): void;
  distribution(name: string, value: number, options?: MetricOptions): void;
}

const MAX_PENDING = 20;
let reporter: Reporter | null = null;
let pending: [string, number, MetricOptions | undefined][] = [];

export function setReporter(next: Reporter | null): void {
  reporter = next;
  if (!next) return;
  for (const [name, value, options] of pending) next.distribution(name, value, options);
  pending = [];
}

export function reportError(error: unknown, componentStack?: string): void {
  if (reporter) reporter.captureException(error, componentStack);
  else console.error(error, componentStack ?? '');
}

export function recordMetric(name: string, value: number, options?: MetricOptions): void {
  if (reporter) reporter.distribution(name, value, options);
  else if (pending.length < MAX_PENDING) pending.push([name, value, options]);
}

export const pendingMetricCount = (): number => pending.length;
