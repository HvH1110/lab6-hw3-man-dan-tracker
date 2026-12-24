import { fireEvent, render, screen } from '@testing-library/react';
import type { Metric } from 'web-vitals';
import { ErrorBoundary } from '../../src/components/ErrorBoundary.tsx';
import { pendingMetricCount, recordMetric, reportError, setReporter, type Reporter } from '../../src/monitoring/report.ts';
import { NO_PERSONAL_DATA, initSentry } from '../../src/monitoring/sentry.ts';
import { VITAL_UNITS, startVitals, toDistribution } from '../../src/monitoring/vitals.ts';

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(),
  browserTracingIntegration: vi.fn(() => ({ name: 'BrowserTracing' })),
  metrics: { distribution: vi.fn() },
}));
vi.mock('@sentry/react', () => sentry);

const fakeReporter = () => ({
  captureException: vi.fn<Reporter['captureException']>(),
  distribution: vi.fn<Reporter['distribution']>(),
});

afterEach(() => {
  setReporter(null);
  vi.clearAllMocks();
});

describe('web vitals', () => {
  it('sends CLS without a unit and every duration vital in milliseconds', () => {
    expect(VITAL_UNITS).toEqual({ CLS: undefined, FCP: 'millisecond', INP: 'millisecond', LCP: 'millisecond', TTFB: 'millisecond' });
    const [name, value, options] = toDistribution({ name: 'CLS', value: 0.08, rating: 'good', navigationType: 'navigate' });
    expect([name, value]).toEqual(['web_vital.cls', 0.08]);
    expect(options).not.toHaveProperty('unit');
    expect(toDistribution({ name: 'LCP', value: 1800, rating: 'good', navigationType: 'reload' })).toEqual([
      'web_vital.lcp',
      1800,
      { unit: 'millisecond', attributes: { rating: 'good', navigation_type: 'reload' } },
    ]);
  });

  it('records each finalised vital through the reporter', () => {
    const record = vi.fn();
    const emitters: ((m: Metric) => void)[] = [];
    startVitals([(cb) => emitters.push(cb), (cb) => emitters.push(cb)], record);
    emitters[0]?.({ name: 'INP', value: 120, rating: 'good', navigationType: 'navigate' } as Metric);
    expect(record).toHaveBeenCalledWith('web_vital.inp', 120, expect.objectContaining({ unit: 'millisecond' }));
  });

  it('queues a bounded number of metrics until a reporter exists, then flushes them', () => {
    for (let i = 0; i < 30; i += 1) recordMetric('m', i);
    expect(pendingMetricCount()).toBe(20);
    const reporter = fakeReporter();
    setReporter(reporter);
    expect(reporter.distribution).toHaveBeenCalledTimes(20);
    expect(pendingMetricCount()).toBe(0);
  });
});

describe('initSentry', () => {
  it('does nothing without a DSN', async () => {
    expect(await initSentry({ MODE: 'production' })).toBe(false);
    expect(await initSentry({ MODE: 'production', VITE_SENTRY_DSN: '  ' })).toBe(false);
    expect(sentry.init).not.toHaveBeenCalled();
  });

  it('initialises with personal-data collection off and routes errors and metrics to Sentry', async () => {
    const dsn = ['https://public', 'o0.ingest.example.invalid/1'].join('@');
    expect(await initSentry({ MODE: 'production', VITE_SENTRY_DSN: dsn, VITE_SENTRY_RELEASE: 'abc123' })).toBe(true);
    expect(sentry.init).toHaveBeenCalledWith(expect.objectContaining({ dsn, environment: 'production', release: 'abc123', dataCollection: NO_PERSONAL_DATA }));
    expect(NO_PERSONAL_DATA).toEqual({ userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false });
    const boom = new Error('boom');
    reportError(boom, 'at Dashboard');
    expect(sentry.captureException).toHaveBeenCalledWith(boom, { contexts: { react: { componentStack: 'at Dashboard' } } });
    recordMetric('web_vital.cls', 0.1);
    expect(sentry.metrics.distribution).toHaveBeenCalledWith('web_vital.cls', 0.1, undefined);
  });
});

describe('ErrorBoundary', () => {
  it('reports a render error and shows a recoverable fallback', () => {
    const reporter = fakeReporter();
    setReporter(reporter);
    let explode = true;
    function Bomb() {
      if (explode) throw new Error('render failed');
      return <p>recovered</p>;
    }
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );
    quiet.mockRestore();
    expect(screen.getByRole('alert').textContent).toContain('Something went wrong');
    expect(reporter.captureException).toHaveBeenCalledWith(expect.objectContaining({ message: 'render failed' }), expect.any(String));
    explode = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('recovered')).toBeDefined();
  });
});
