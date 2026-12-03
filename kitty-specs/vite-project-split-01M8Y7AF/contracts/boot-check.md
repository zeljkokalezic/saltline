# Contract: boot check

## Setup

- Server: `vite preview` serving the production `dist/` (root `/` and, for the
  sub-path test, a second server with base `/saltline/`).
- Browser: Playwright Chromium, headless, args
  `--use-angle=swiftshader --enable-unsafe-swiftshader`, viewport 1280×720.
- Network: requests to `fonts.googleapis.com` and `fonts.gstatic.com` are
  aborted before navigation.
- URL: `<base>?autostart=1&noaudio=1&seed=4207`.

## Verdict rules (all must hold for PASS)

1. A WebGL context is available in the page (otherwise FAIL with reason
   "WebGL unavailable" — never a vacuous pass).
2. `window.__ready === true` within 45 s of navigation.
3. `window.__fatal === null` at the end.
4. `window.__errors` is empty at the end.
5. No uncaught page exceptions (`pageerror`) during the run.
6. No console messages of type `error`, except "Failed to load resource" /
   `net::ERR_FAILED` for the blocked font hosts.
7. `.menu` `data-screen === "none"` within 15 s after ready (game entered play
   via autostart).
8. Frames keep advancing after rule 7: over a 15 s observation window,
   `window.__frames` increases by at least 10 in total AND by at least 1 in
   the second half (last 7.5 s). The late-half condition catches a game that
   renders an opening burst and then freezes.

   *Amended 2026-12-03 (WP03):* the original "≥ 20 frames in 5 s" is
   unreachable under headless SwiftShader on the dev machine (measured: a
   12–17 frame burst, a ~6 s stall, then ~0.35 fps). Frame *rate* is not this
   check's job — that is `npm run bench` on a real GPU (SALT-003).

On FAIL the verdict lists every broken rule and the captured errors.

## Negative test

The route for `**/game/saltline.js` is fulfilled with a script that throws
during boot (e.g. `throw new Error('injected boot failure')`). `checkBoot`
must return `pass: false` with a reason naming the missing ready signal or the
page error. The test asserts that FAIL.

## Reliability

NFR-003: 10/10 PASS on an unchanged build (`npx playwright test --repeat-each=10`
for the root test), 3/3 FAIL for the negative test.
