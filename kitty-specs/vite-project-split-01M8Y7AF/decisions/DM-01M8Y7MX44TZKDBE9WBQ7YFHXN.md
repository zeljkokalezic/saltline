# Decision Moment `01M8Y7MX44TZKDBE9WBQ7YFHXN`

- **Mission:** `vite-project-split-01M8Y7AF`
- **Origin flow:** `plan`
- **Slot key:** `plan.environment.node-runtime`
- **Input key:** `node_runtime_install`
- **Status:** `resolved`
- **Created:** `2026-12-03T15:16:27.908192+00:00`
- **Resolved:** `2026-12-03T15:17:17.733040+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Node.js and npm are not installed on this machine (Python Playwright 1.65 with Chromium is). The charter's tooling (Vite, Vitest, Playwright Test) needs Node. How should Node be provided?

## Options

- Install current Node Active LTS via nvm (per-user)
- Install via distro package manager
- Owner installs Node themselves
- Other

## Final answer

Install current Node Active LTS via nvm (per-user), pinned in .nvmrc

## Rationale

_(none)_

## Change log

- `2026-12-03T15:16:27.908192+00:00` — opened
- `2026-12-03T15:17:17.733040+00:00` — resolved (final_answer="Install current Node Active LTS via nvm (per-user), pinned in .nvmrc")
