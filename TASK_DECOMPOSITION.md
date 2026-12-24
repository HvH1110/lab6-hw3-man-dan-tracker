# Work Breakdown Structure (WBS) — Homework 3

Objective: the **Man Dan FC Crisis & Streak Tracker**, a live consecutive losing-streak counter, a
second-from-bottom relegation table with matchday deltas, and post-match fan reaction stories. Delivered with a
GitHub Actions quality gate (typecheck, lint, Vitest, Playwright), Sentry error and Core Web Vitals monitoring,
Lighthouse ≥ 95 and a deploy workflow.

> RULE: Never prompt AI with more than one sub-task at a time. One task = one commit.

| # | Task | Verification | Commit |
|---|------|--------------|--------|
| 3.0 | Project rules, WBS, `AGENTS.md` | Review | `chore: add project rules, task decomposition and agents.md` |
| 3.1 | Toolchain: React 19 + Vite + TS strict + ESLint + Vitest + Playwright | typecheck, lint, test | `chore: scaffold react 19 toolchain with vitest and playwright` |
| 3.2 | Contracts + pure standings / streak engine with bug-first edge-case tests | Vitest | `feat(domain): compute standings and losing streaks from match results` |
| 3.3 | Dashboard UI: streak counter, standings table with deltas, fan reaction stories, live matchday replay | RTL + Chrome | `feat(web): build accessible streak and relegation dashboard` |
| 3.4 | Observability: Sentry React + web-vitals with correct units, error boundary | Unit tests | `feat(obs): report errors and core web vitals to sentry` |
| 3.5 | CI/CD: `.github/workflows/ci.yml` (Node 24) + Playwright E2E + deploy workflow | Local run of every gate | `ci: add quality gate and deploy workflows` |
| 3.6 | README, Lighthouse report, `AI_FAILURE_AUDIT.md` | Manual review | `docs: add readme, lighthouse report and ai failure audit` |

## Checklist

- [x] Task 3.0: Write rules, WBS and AGENTS.md
- [x] Task 3.1: Scaffold toolchain
- [x] Task 3.2: Standings and streak engine
- [x] Task 3.3: Dashboard UI
- [x] Task 3.4: Observability
- [x] Task 3.5: CI/CD workflows
- [x] Task 3.6: README, Lighthouse and audit
