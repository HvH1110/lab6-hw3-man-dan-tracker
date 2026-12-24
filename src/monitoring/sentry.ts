import { setReporter } from './report.ts';

export const NO_PERSONAL_DATA = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
} as const satisfies NonNullable<import('@sentry/react').BrowserOptions['dataCollection']>;

export interface MonitoringEnv {
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_SENTRY_ENVIRONMENT?: string;
  readonly VITE_SENTRY_RELEASE?: string;
  readonly MODE: string;
}

/**
 * Sentry only when a DSN is configured; the SDK is a separate chunk loaded on demand, so builds without a DSN
 * (local, forks, CI) ship and run none of it. Sampled tracing, and no auth token in the client: source-map upload
 * would use SENTRY_AUTH_TOKEN as a CI secret, never a VITE_ variable.
 *
 * Privacy: SDK v11 replaced `sendDefaultPii` with `dataCollection`, whose defaults COLLECT user info, cookies,
 * headers, bodies and query params. Every category is switched off explicitly.
 */
export async function initSentry(env: MonitoringEnv = import.meta.env): Promise<boolean> {
  const dsn = env.VITE_SENTRY_DSN?.trim();
  if (!dsn) return false;
  const Sentry = await import('@sentry/react');
  Sentry.init({
    dsn,
    environment: env.VITE_SENTRY_ENVIRONMENT ?? env.MODE,
    ...(env.VITE_SENTRY_RELEASE ? { release: env.VITE_SENTRY_RELEASE } : {}),
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: 0.2,
    dataCollection: NO_PERSONAL_DATA,
  });
  setReporter({
    captureException: (error, componentStack) =>
      Sentry.captureException(error, componentStack ? { contexts: { react: { componentStack } } } : undefined),
    distribution: (name, value, options) => Sentry.metrics.distribution(name, value, options),
  });
  return true;
}
