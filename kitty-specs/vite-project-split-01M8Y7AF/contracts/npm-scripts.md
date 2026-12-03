# Contract: npm scripts

All commands run from the repo root with the Node version from `.nvmrc`.
Exit code 0 = success, non-zero = failure.

| Script | Does | Must |
|---|---|---|
| `npm run dev` | Vite dev server | Serve the game at the printed localhost URL; boots to the title screen |
| `npm run build` | Vite production build into `dist/` | Exit 0; `dist/index.html`, `dist/game/saltline.js` (byte-identical to capture), `dist/assets/*.css` |
| `npm run preview` | Serve `dist/` | Game boots from the served build |
| `npm test` | Vitest run (non-watch) | Fidelity test passes; fails if CSS or script bytes differ from the capture |
| `npm run check:boot` | Build, then Playwright boot check (root, `/saltline/`, negative test) | Exit 0 only if all three tests pass; < 90 s |
| `npm run check` | `npm run build && npm test && npm run check:boot` | The SALT-001 handoff gate |
| `npm run bench` | Owner-run frame-time comparison (headed, real GPU) | Prints the report in contracts/bench-compare.md; exit 0 on PASS, 1 on FAIL |

Install contract: `npm ci --ignore-scripts && npx playwright install chromium`.
