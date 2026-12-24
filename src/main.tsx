import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { reportError } from './monitoring/report.ts';
import { initSentry } from './monitoring/sentry.ts';
import { startVitals } from './monitoring/vitals.ts';
import './styles.css';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Missing #root mount container');

void initSentry().catch((error: unknown) => console.error('Sentry failed to load', error));
startVitals();

createRoot(rootEl, {
  // Errors outside any boundary (event handlers re-thrown by React, root-level failures).
  onUncaughtError: (error, info) => reportError(error, info.componentStack),
}).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
