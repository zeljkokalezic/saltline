# Contract: npm scripts (updated by this mission)

All commands run from the repo root with the Node version from `.nvmrc`.
Exit code 0 = success, non-zero = failure. Rows marked **new** or **changed**
are this mission's; the rest are unchanged.

| Script | Does | Must |
|---|---|---|
| `npm run dev` / `build` / `preview` | unchanged | unchanged |
| `npm test` | Vitest run | Fidelity tests and `compare.js` unit tests pass |
| `npm run lint` **new** | `biome check` on owned code | Exit 0 when formatting and lint are clean; never touches excluded paths |
| `npm run format` **new** | `biome check --write` on owned code | Rewrites only owned code |
| `npm run check:boot` **changed** | Build, then Playwright project `boot` only | Same three boot tests and rules; < 60 s (NFR-004) |
| `npm run check:visual` **new** | Build, then Playwright project `visual` | All scenes match references within tolerance |
| `npm run check:replay` **new** | Build, then Playwright project `replay` | Both replays match expectations |
| `npm run check` **changed** | `vite build && npm run lint && vitest run && playwright test` (all projects) | The SALT-001 handoff gate; < 3 min from a clean build (NFR-005) |
| `npm run test:refresh` **new** | Build, then visual + replay projects with reference/expectation update | The ONLY way references and expectations are created or changed; prints what changed |
| `npm run bench` | unchanged | unchanged |

Playwright projects: `boot` (`boot.spec.js`), `visual` (`visual.spec.js`),
`replay` (`replay.spec.js`), all with the same SwiftShader launch options,
1280×720, DPR 1, fonts blocked. A normal run never updates snapshots
(`updateSnapshots: 'none'`).

Install contract: `npm ci --ignore-scripts && npx playwright install chromium`.

No commit hook (contracts/post-commit-check.md): commits never run checks.
After committing, run the comparison checks as a suggested step — `npm run
check` for the full gate, or `npm run check:visual` / `npm run check:replay`
for a shorter run — before handing off.
