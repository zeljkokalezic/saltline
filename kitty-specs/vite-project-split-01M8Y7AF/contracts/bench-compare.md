# Contract: benchmark comparison (`npm run bench`)

> Correction (2026-12-03, found in WP04): the game enables bench mode with `!!params.bench || location.hash === "#bench"`, so a bare `?bench` (empty value) does NOT enable it. Use `?bench=1` (or `#bench`). Same check in the c27501f capture, so the comparison stays like-for-like.

Owner-run on their own machine with a real GPU. Never run headless.

## Procedure

1. `npm run build`.
2. Extract the captured page (`git show c27501f:index.html`) into a temp dir
   via `scripts/extract-capture.mjs`.
3. Serve the temp dir and `dist/` on two local ports.
4. Launch Chromium **headed**, window 1280×720, `deviceScaleFactor: 1`.
5. For each target, alternating capture/build, 3 runs each:
   open `<url>?bench=1`, record time from navigation to `window.__ready === true`,
   wait 35 s (one full 30 s cinematic loop plus warm-up), read `pre#bench`.
6. Parse `frame ms avg X  median Y  p99 Z`, the GPU line, buffer, quality, DPR
   and the error count.

## Report

```
SALTLINE BENCH COMPARE   GPU: <gpu>   buffer 1280x720  quality <q>  dpr 1
            ready ms (median)   frame ms median (median of 3)   p99
capture     <n>                 <n>                             <n>
build       <n>                 <n>                             <n>
delta       <+/-%>              <+/-%>
verdict     PASS | FAIL   (frame ≤ +5%, ready ≤ +10%, errors 0 on both)
```

The run is invalid (exit 2) if GPU, buffer, quality or DPR differ between
targets, or if either page reports errors.
