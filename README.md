# Lab 06 · Homework 3: Man Dan FC Crisis Tracker, CI/CD & Observability

A dashboard for a **fictional** club, Man Dan FC: the consecutive league losing streak, a relegation table with
2nd-from-bottom status and position changes, a simulated live matchday, and post-match fan reactions. It ships
with a GitHub Actions pipeline (typecheck, ESLint, Vitest, Playwright + axe, Lighthouse budget, Pages deploy) and
Sentry error and Core Web Vitals monitoring.

- Rules: [project-rules.md](project-rules.md) · Agent rules: [AGENTS.md](AGENTS.md) · WBS: [TASK_DECOMPOSITION.md](TASK_DECOMPOSITION.md)
- **[AI_FAILURE_AUDIT.md](AI_FAILURE_AUDIT.md)**: 13 entries with commit hashes: 6 in the slide's code contract
  (CLS in milliseconds, `setMeasurement` dropping INP/CLS, removed `sendDefaultPii`, Node 20…) and 7 in the
  assistant's own drafts.
- Live URL (GitHub Pages, deployed by `deploy.yml` after green CI): https://hvh1110.github.io/lab6-hw3-man-dan-tracker/

| Desktop | Phone (Pixel 7) |
|---|---|
| ![Desktop dashboard](docs/dashboard-desktop.png) | <img src="docs/dashboard-mobile.png" alt="Mobile dashboard" width="260"> |

## Features

| Area | Behaviour |
|------|-----------|
| **Losing streak** | Consecutive league defeats up to the selected matchday, the longest this season, and form (last 5, with text alternatives) |
| **Relegation table** | 3/1/0 points; ties broken by goal difference, goals scored, then name. Relegation zone (bottom 2) announced to screen readers, a "2nd from bottom" badge, gap to safety, and ▲/▼ change since the previous matchday |
| **Time travel** | "After matchday" picker recomputes the table, streak, form and visible fan reactions for any earlier matchday |
| **Live matchday** | Replays matchday 11 minute by minute (deterministic simulated goals, polite live region). At full time the results enter the table and streak |
| **Fan reactions** | Newest first, mood labels, filtered to the selected matchday |

### Streak rules (tested in `tests/unit/engine.test.ts`)
- Only full-time matches count. **Postponed and scheduled matches neither extend nor break a streak** (Man Dan's
  matchday-7 match is postponed in the middle of the current streak).
- A **draw or a win ends** the streak.
- Results are ordered by **kick-off time, never array order**. The data file is deliberately shuffled, and a
  mutation check confirms that removing the sort fails the tests.

## Architecture

```
public/data/season.json ──fetch──▶ useSeason (AbortController, Zod SeasonSchema) ──▶ Dashboard
                                                                                     │
       src/domain/engine.ts  (pure: standings, losingStreak, form, positionDelta, gapToSafety)
                                                                                     │
StreakCard · StandingsTable · LiveMatchday (useLiveReplay) · FanStories ◀────────────┘
ErrorBoundary ─▶ reportError ─┐
web-vitals (CLS/INP/LCP/FCP/TTFB) ─▶ recordMetric ─┴▶ Sentry (lazy chunk, only when VITE_SENTRY_DSN is set)
```

| Path | Responsibility |
|------|----------------|
| `src/domain/schema.ts` | Zod contracts: a score only at full time, no club playing itself, no unknown clubs |
| `src/domain/engine.ts` | Pure functions; all numbers on screen come from here |
| `src/data/season.ts` | Fetch + validate, with loading, retryable-error and invalid-data states |
| `src/live/` | Deterministic goal script and the timer hook (cleared at full time and on unmount) |
| `src/components/` | Dashboard UI and the error boundary |
| `src/monitoring/` | Sentry init, the reporter queue, web-vitals units |
| `scripts/generate-season.ts` | Seeded generator for the fictional 12-club season (`npm run data`) |
| `tests/unit` · `tests/e2e` | 33 Vitest tests · 12 Playwright runs (desktop + Pixel 7) |

## Run

```bash
npm install
npm run dev                  # http://localhost:5173  (if the port is blocked: npm run dev -- --host 127.0.0.1 --port 4173)
npm run typecheck && npm run lint && npm test
npx playwright install chromium && npm run test:e2e
npm run build && npx @lhci/cli@0.18.0 autorun   # Lighthouse budget, same as CI
```

## Monitoring (Sentry)

Copy `.env.example` to `.env.local` and set `VITE_SENTRY_DSN` (optional `VITE_SENTRY_ENVIRONMENT`,
`VITE_SENTRY_RELEASE`). **Without a DSN, no Sentry code is downloaded or run.**

- Errors: `ErrorBoundary` (component stack, retry button) and `createRoot({ onUncaughtError })`.
- Tracing: `browserTracingIntegration()`, sampled at 20%.
- Web vitals: `Sentry.metrics.distribution('web_vital.lcp' | 'web_vital.inp' | 'web_vital.cls' | …)` with `rating`
  and `navigation_type` attributes. **CLS has no unit** (a score); the others are in milliseconds.
- Privacy: SDK 11's `dataCollection` defaults collect user info, cookies, headers, bodies and query params. All of
  them are turned off.
- For production, set a repository **variable** `SENTRY_DSN`; `deploy.yml` passes it to the build together with
  the commit SHA as the release. Never put `SENTRY_AUTH_TOKEN` in a `VITE_` variable, because those are compiled
  into the public bundle.

## CI/CD

| Workflow | Trigger | Jobs |
|---|---|---|
| `.github/workflows/ci.yml` | push to `main`, pull requests, manual | **quality** (typecheck, lint, Vitest, build) · **e2e** (Playwright desktop + Pixel 7 Chromium, axe WCAG 2.2 A/AA, HTML report artifact) · **lighthouse** (LHCI, every category ≥ 0.95) |
| `.github/workflows/deploy.yml` | CI succeeded on a push to `main`, or manual | build the exact tested SHA with the Pages base path, then deploy to GitHub Pages |

Node 24, `actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`, read-only token by default
(Pages permissions only on the deploy job).

## Lighthouse (13.9.1, production build)

| Profile | Performance | Accessibility | Best practices | SEO | Key metrics |
|---|---|---|---|---|---|
| Mobile (default throttling) | **100** | **100** | **100** | **100** | LCP 0.8 s · CLS 0 · TBT 0 ms |
| Desktop (LHCI, 3 runs) | **99** | **100** | **100** | **100** | |

Reports: [docs/lighthouse/](docs/lighthouse/) (open the `.html` files in a browser).

## Verification

- [x] 33 unit tests: streak edges (draw/win end it, postponed ignored, kick-off order), tie-breaks, schema
      rejections, timer hook with fake timers (no leaked intervals), dashboard states, monitoring units and privacy.
- [x] 12 Playwright runs on desktop and Pixel 7: axe WCAG 2.2 A/AA before and after a full live replay, no page or
      table overflow on a phone, keyboard access, table updated at full time.
- [x] Mutation checks: removing the kick-off sort or the interval cleanup makes tests fail.
- [x] Every CI step run locally from a clean `npm ci` with `CI=true`.
- [x] Secret scan (HW2's scanner) over the repository: 0 findings. No `.env` tracked.

### Not verified here
- **GitHub Actions did not run.** GitHub refused to start the jobs: *"The job was not started because your account
  is locked due to a billing issue."* Once the account's billing is resolved (GitHub → Settings → Billing), re-run
  the CI workflow. The deploy then publishes the live URL above, which returns 404 until then.
- Sentry was tested with a mocked SDK; no events were sent to a real Sentry project (no DSN here).

All clubs, matches and fan handles are invented. Any resemblance to real clubs is coincidental.
