# Contract: benchmark against a baseline build (FR-012, NFR-003)

Script: `scripts/bench-compare.mjs`.

## New option

```
--baseline <dir>   compare <dir> (a built site, e.g. the pre-mission dist/) against dist/ instead of the capture
```

- `<dir>` must exist and contain `index.html`; otherwise it is a usage error (exit 2).
- With `--baseline`, the targets are `baseline` and `build`, run alternately as now (baseline, build,
  baseline, …). Both are served the same way as `dist/`: a static server, with Google Fonts blocked as
  now.
- Thresholds, validity checks (GPU, buffer size, quality, DPR, page errors), `--runs`, `--seconds`,
  `--smoke`, `--keep` and `--port-base` behave exactly as for the capture. Exit codes are unchanged:
  0 PASS, 1 FAIL, 2 INVALID.
- The report shows, for both targets, the median frame time, the p99 frame time and the time to ready,
  plus the deltas. Its header names the baseline directory and, when the directory is inside a git work
  tree, the commit it was built from.
- Without `--baseline`, behaviour and output are byte-for-byte as before.

## Owner procedure

The exact commands are in quickstart.md:

1. build the pre-mission build from `main` in a separate worktree;
2. run `npm run bench -- --baseline <that>/dist`;
3. record the verdict, the medians and p99s, and the three-from-npm p99 note for comparison.

The agent side runs only `--smoke --runs 1 --baseline …` to verify the harness.
