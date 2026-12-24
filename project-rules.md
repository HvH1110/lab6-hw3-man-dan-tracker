# Project Rules — Lab 06 / Homework 3: Man Dan FC Streak Tracker, CI/CD & Observability

Binding for every human or AI contribution (see also `AGENTS.md`).

## 1. Workflow
1. Work only on tasks in `TASK_DECOMPOSITION.md`; one sub-task per prompt and per commit (Conventional Commits).
2. Merging requires a green CI run: `tsc --noEmit`, ESLint, Vitest, Playwright E2E (`.github/workflows/ci.yml`).
3. Every AI-generated defect is logged in `AI_FAILURE_AUDIT.md` (prompt, faulty output, root cause, verified fix + commit).

## 2. Domain correctness
- Standings and streaks are **pure functions** of the match list: a draw or a win ends a losing streak, postponed or
  unplayed matches are ignored, matches are ordered by kick-off time (not array order), and ties in the table are
  broken by points → goal difference → goals scored → name.
- "2nd from bottom" is computed from the sorted table, and the delta against the previous matchday is shown.
- Every streak edge case has a Vitest regression test written before the fix (bug-first).

## 3. Stack
- React 19 `createRoot`, TypeScript strict, Zod v4 at every data boundary, CSS Modules. No `any`.
- Sentry (`@sentry/react`) is initialised only when `VITE_SENTRY_DSN` is set; Core Web Vitals (LCP, INP, CLS) are
  reported with correct units (CLS is unitless).
- Node 24 LTS in CI (Node 20 reached end of life in April 2026).

## 4. Accessibility & delivery
- WCAG 2.2 AA: semantic table markup, ≥ 44×44 px targets, contrast ≥ 4.5:1, live regions for score updates,
  reduced-motion support. Lighthouse Accessibility ≥ 95 (report committed under `docs/lighthouse/`).
- `.env` is git-ignored; `.env.example` documents every variable. **BANNED:** committed secrets or DSNs with tokens.
