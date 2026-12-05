# Contract: build output and render stats

**Covers**: FR-002, FR-005, FR-012, FR-015, NFR-003, NFR-004, NFR-006, C-004.

## `dist/` after `vite build`

| Item | Requirement |
|---|---|
| `dist/index.html` | Same shell as `index.html`: fonts link, local stylesheet, `#app` markup, then exactly one `<script type="module" crossorigin src="./assets/<name>-<hash>.js">` emitted by Vite. Relative URLs (`base: './'`), so the `/saltline/` sub-path boot keeps working. |
| `dist/assets/*.css` | Byte-identical to the captured CSS (`cssMinify: false` unchanged). |
| `dist/assets/*.js` | The game entry, with three.js bundled in. **Exactly one three.js copy**: three's instance-registration warning `WARNING: Multiple instances of Three.js being imported.` occurs exactly once (each copy has it once; `__THREE__` itself appears twice per copy). |
| `dist/game/saltline.js` | **Absent**, and no other file carries the embedded library. |
| Size | Total bytes of `dist/assets/*.js` ≤ 1,531,183 (the captured game script 1,391,985 + 10%, NFR-004). |
| Network | No new runtime URL. Google Fonts remain the only external request (the boot check already fails on others). |

## `tests/unit/build-output.test.js` (skipped when `dist/` is absent, like the existing build tests)

- Reads `dist/index.html`, finds the module script, and asserts the rows above: one copy, no
  `dist/game/saltline.js`, the size budget, and the module script tag.
- Asserts `require('three/package.json').version === '0.180.0'` and that `package.json` pins `"three": "0.180.0"`
  exactly (no range).

## Render stats check (Playwright)

- **Scene**: the visual suite's in-game scene settings (seed 4207, `q=test`, `dynres=0`, the same shot setup),
  read after the same number of frames.
- **Read**: `await page.evaluate(() => window.__G.render.stats())` → `{ calls, tris }`.
- **Compare**: exact equality with `tests/fixtures/render-stats.json`.
- **Record**: only `STATS_REFRESH=1 STATS_BUILD=<pre-swap|post-swap> npx playwright test --project stats` writes
  the fixture. `npm run test:refresh` never refreshes stats. It is first run on the **pre-swap** build in IC-01,
  and its commit lands before the swap. Any later re-record is a refresh under refresh-protocol.md.
- On failure, print expected vs actual for each field.

## Benchmark (owner-run, method unchanged, C-006)

- `npm run bench` (default 3 runs per target, capture vs build, visible browser on the owner's GPU).
- Pass: the bench verdict `PASS`, which means median frame time delta ≤ +5%, ready time delta ≤ +10% and 0
  errors on both targets. The p99 for both targets is recorded alongside.
- The output is pasted into the WP Activity Log with the GPU line.
