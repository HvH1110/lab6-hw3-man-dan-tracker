# AGENTS.md

Instructions for AI coding agents working in this repository. Humans: see `README.md`. Binding rules: `project-rules.md`.

## Project
Man Dan FC losing-streak and relegation dashboard (Lab 06 / Homework 3): React 19, TypeScript strict, Zod v4,
Vitest, Playwright, Sentry. All club, match and fan data is fictional.

## Commands
```bash
npm install
npm run dev          # http://localhost:5173
npm run typecheck    # 0 errors
npm run lint         # 0 errors
npm test             # Vitest
npm run test:e2e     # Playwright (npx playwright install chromium first)
```

## Pull request checklist
1. One WBS task per commit; CI green (typecheck, lint, Vitest, Playwright).
2. Streak or standings changes come with a regression test that fails before the fix.
3. AI-generated defects you fixed are logged in `AI_FAILURE_AUDIT.md`.

## Strictly forbidden
- `ReactDOM.render`, `any`, committed `.env` files or Sentry auth tokens, Node versions below 24 in CI
- Computing streaks from array order instead of kick-off time; counting postponed matches
