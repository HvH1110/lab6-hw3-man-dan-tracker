# AI Failure Audit — Lab 06 / Homework 3

Built with an AI coding assistant (Claude), one WBS sub-task per prompt. **Part A** covers the lab's code contract
(slide 34: `ci.yml` + `src/lib/observability.ts`), which an assistant reproduces when told to "follow the slide".
Each item was checked against the installed packages (`@sentry/react` 11.29, `web-vitals` 6.2) or current GitHub
releases. **Part B** covers defects in the assistant's own drafts. Each entry has the mandatory 4-part post-mortem:
**(1) prompt**, **(2) faulty output**, **(3) root cause**, **(4) verified fix and commit**.

---

## Part A — Reference-snippet failures

### A1. CLS reported in milliseconds
1. **Prompt:** "Track Core Web Vitals in Sentry per slide 34."
2. **Faulty output:** `Sentry.setMeasurement(metric.name, metric.value, 'millisecond')` for every vital, including CLS.
3. **Root cause:** CLS is a unitless layout-shift score (good < 0.1), not a duration. Sentry would show "0.08 ms", and
   a threshold written in time units can never match.
4. **Fix (`2312959`):** a unit table, `VITAL_UNITS`: CLS has no unit; LCP, INP, FCP and TTFB are `millisecond`.
   A unit test pins the table and checks that the CLS payload has no `unit` field.

### A2. `setMeasurement` silently drops INP and CLS
1. **Prompt:** as A1.
2. **Faulty output:** `trackCoreWebVitals()` calling `Sentry.setMeasurement` whenever web-vitals reports.
3. **Root cause:** in SDK 11, `setMeasurement` only adds an event to the *active root span*
   (`const rootSpan = activeSpan && getRootSpan(activeSpan); if (rootSpan) …`). web-vitals finalises INP and CLS when
   the page is hidden, after the pageload span has ended, so there is no active span and the value is discarded with
   no error. Read in `@sentry/core/build/esm/chunks/cacheOrigin.js`.
4. **Fix (`2312959`):** `Sentry.metrics.distribution('web_vital.<name>', value, { unit, attributes: { rating,
   navigation_type } })`, which does not depend on a span. Metrics recorded before the lazy SDK loads wait in a
   bounded queue of 20 (tested).

### A3. `sendDefaultPii` no longer exists, and the new defaults collect personal data
1. **Prompt:** "Initialise Sentry without sending personal data."
2. **Faulty output:** `Sentry.init({ dsn, sendDefaultPii: false, … })`, the pattern from SDK 7–9 documentation.
3. **Root cause:** SDK 11 replaced the flag with `dataCollection`. Its documented defaults are `userInfo: true`,
   `cookies: true`, all headers, all bodies and query params. Omitting the option (or keeping the dead flag in an
   untyped JS file) collects *more* than before. TypeScript caught it here: "`sendDefaultPii` does not exist in type
   `BrowserOptions`".
4. **Fix (`2312959`):** `dataCollection: NO_PERSONAL_DATA`, with all five categories off, typed with `satisfies`
   against the SDK type and asserted in a test.

### A4. Sentry always bundled, always initialised, tracing every session
1. **Prompt:** as A1.
2. **Faulty output:** a top-level `import * as Sentry from '@sentry/react'` with `Sentry.init({ dsn:
   import.meta.env.VITE_SENTRY_DSN, tracesSampleRate: 1.0 })`.
3. **Root cause:** the static import puts the whole SDK (152 kB gzip in this build) on the critical path even when no
   DSN is configured, hurting the "Lighthouse ≥ 95" requirement. `tracesSampleRate: 1.0` in production sends a
   transaction for every visit, which during matchday spikes is exactly when quota runs out.
4. **Fix (`2312959`):** `initSentry()` returns early without a DSN and otherwise loads the SDK with `import()`
   (separate chunk, not preloaded, verified in the build output). Tracing is sampled at 0.2. Tests cover both paths
   with a mocked SDK.

### A5. CI on Node 20 and superseded action majors
1. **Prompt:** "Create `.github/workflows/ci.yml` per slide 34."
2. **Faulty output:** `actions/checkout@v4`, `actions/setup-node@v4`, `node-version: 20`.
3. **Root cause:** Node 20 is end-of-life and below this project's `engines` (≥ 24). The current majors (checked with
   `gh api repos/actions/*/releases/latest`) are checkout v7, setup-node v7 and upload-artifact v7.
4. **Fix (`dc522db`):** Node 24 everywhere, current majors, a read-only `GITHUB_TOKEN`, and concurrency that cancels
   superseded runs.

### A6. "Lighthouse ≥ 95 verified" without anything measuring it
1. **Prompt:** as A5.
2. **Faulty output:** a single job ending with `npx playwright test`, with `npx playwright install --with-deps`
   (every browser), no report artifact, no Lighthouse step and no deployment, while the slide's checklist marks
   Lighthouse and the live URL as "VERIFIED".
3. **Root cause:** a claim was copied into the checklist without a gate that could fail.
4. **Fix (`dc522db`):** three parallel jobs (quality, E2E with Chromium only and an uploaded report, Lighthouse CI
   asserting ≥ 0.95 in four categories) plus `deploy.yml`, which deploys to Pages only after CI succeeds on a push to
   `main` and checks out the exact SHA that CI tested.

---

## Part B — Defects in the assistant's own drafts

### B1. Wrong hand-computed expectations in the standings tests
1. **Prompt:** "Task 3.2: tests for the standings tie-breaks and the matchday delta."
2. **Faulty output:** a test expecting `['pines', 'harbour', 'rovers', 'man-dan']` and a delta of `-1`.
3. **Root cause:** the expectations were computed in the assistant's head. Man Dan and Rovers were level on points
   and goal difference, but Man Dan had scored more (2 vs 1) and ranks above. Man Dan also fell two places, not one.
   The engine was right and the test was wrong.
4. **Fix (`7387ba2`):** recomputed by hand, with the arithmetic written into comments next to each assertion.
   Mutation check: removing the kick-off sort in `playedMatches` fails the ordering test.

### B2. Full-time detection as a setState-in-effect, and a callback that restarted the clock
1. **Prompt:** "Task 3.3: a live matchday replay hook."
2. **Faulty output:** a second `useEffect` watching `state` that called `setState({ status: 'FULL_TIME' })` and
   `onFullTime()`, with `onFullTime` in its dependency list.
3. **Root cause:** reacting to state with more state causes an extra render (react-hooks lint rule), and an inline
   callback from the parent changes on every render, so listing it as a dependency re-runs the effect.
4. **Fix (`ee77444`):** the interval callback itself detects minute 90, clears the timer, sets the state and reports
   once. `onFullTime` goes through `useEffectEvent`. Tests with fake timers: exactly one report, zero timers left,
   and a new callback mid-match keeps the clock. Mutation check: removing the interval cleanup fails the
   unmount test.

### B3. Suppressing a lint rule that is not installed
1. **Prompt:** as B2 (form pills keyed by index).
2. **Faulty output:** `// eslint-disable-next-line react/no-array-index-key`.
3. **Root cause:** `eslint-plugin-react` is not part of this config, so ESLint fails with "Definition for rule …
   was not found". The comment was boilerplate, not a response to a real warning.
4. **Fix (`ee77444`):** removed. Only a code comment explains why the index is the identity of a positional list.

### B4. Two landmarks with the same name
1. **Prompt:** as B2 (scrollable standings table).
2. **Faulty output:** the scroll container used `role="region" aria-labelledby="table-title"`, the same name as its
   parent section.
3. **Root cause:** a screen-reader landmark list then shows "League table" twice, with no way to tell them apart.
4. **Fix (`ee77444`):** the scroller is labelled "Standings table, scrollable". The E2E test now reaches it with Tab.

### B5. Points and change columns cut off on phones
1. **Prompt:** as B2.
2. **Faulty output:** a nine-column table that scrolled horizontally at 412 px, with Pts and Change off-screen.
3. **Root cause:** the page-level overflow check passed because the table scrolled inside its own region. The most
   important columns were still hidden, which was found only by looking at the Pixel 7 screenshot.
4. **Fix (`ee77444`):** W, D and L are hidden below 30rem (P and GD stay), and the E2E test now also requires the
   *table* region not to overflow.

### B6. SEO 91 on mobile because of the SPA fallback
1. **Prompt:** "Task 3.5: Lighthouse report."
2. **Faulty output:** no `robots.txt`. The static server answered `/robots.txt` with `index.html`.
3. **Root cause:** Lighthouse parsed the HTML as robots rules ("Syntax not understood"). Desktop LHCI did not show it
   because its static server returns 404 instead of falling back.
4. **Fix (`dc522db`):** `public/robots.txt` and `public/llms.txt`. Mobile is now 100/100/100/100.

### B7. `sort -u` silently untracked `.env.example`
1. **Prompt:** "Task 3.1: add Playwright output folders to `.gitignore`."
2. **Faulty output:** `printf … >> .gitignore; sort -u .gitignore -o .gitignore`.
3. **Root cause:** `.gitignore` is order-sensitive. Sorting moved `!.env.example` above `.env.*`, which then ignored
   the template again, so the required `.env.example` was never committed. The pre-push check of tracked files
   caught it, and `git check-ignore -v` confirmed the cause.
4. **Fix (`15ba810`):** the exception is last, with a comment that its position matters.
