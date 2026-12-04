# Decision Moment `01M8YMM2X8CZTJJPJ7XTQKCPHW`

- **Mission:** `behaviour-safety-net-01M8YJY4`
- **Origin flow:** `specify`
- **Slot key:** `specify.automation.ci`
- **Input key:** `ci_substitute`
- **Status:** `resolved`
- **Created:** `2026-12-03T19:03:12.552210+00:00`
- **Resolved:** `2026-12-03T19:04:47.460419+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

No git remote exists, so there's nowhere to run CI. How should checks run automatically?

## Options

- Local git pre-push hook runs npm run check; CI workflow file added for when a remote exists (Recommended)
- Local hook only
- Nothing automatic; manual npm run check
- Other

## Final answer

Local git hook only; no CI workflow

## Rationale

_(none)_

## Change log

- `2026-12-03T19:03:12.552210+00:00` — opened
- `2026-12-03T19:04:47.460419+00:00` — resolved (final_answer="Local git hook only; no CI workflow")

## Amendment (owner, 2026-12-04)

The owner changed the automation decision: **no commit hook**. The comparison
checks take minutes, so commits must stay fast and unblocked. Automation is
local commands only: run `npm run check` (or `check:visual` / `check:replay`)
after committing as a suggested step; nothing runs on commit itself. No CI
workflow. This amendment supersedes the original "Local git hook only" answer.

