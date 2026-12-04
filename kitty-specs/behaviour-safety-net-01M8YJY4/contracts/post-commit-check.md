# Contract: post-commit comparison suggestion

There is **no commit hook**. Commits never run tests, lint or builds, and are
never blocked or slowed by them (owner amendment 2026-12-04; supersedes the
earlier pre-commit-hook contract).

Instead, the workflow **suggests running the comparison checks after
committing**:

- Full gate (handoff): `npm run check` — build, Biome lint, Vitest and all
  Playwright projects (boot, visual, replay). Target < 3 min (NFR-005); this
  remains the SALT-001 handoff gate.
- Shorter comparison runs after a commit: `npm run check:visual` and
  `npm run check:replay` (or `npm run check:boot` for the boot rules only).
  Each rebuilds `dist/` before running its project.

Rules:

- Nothing runs automatically on commit: no `.githooks/`, no `hooks:install`
  script, no `core.hooksPath` configuration, no pre-push hook and no CI.
- The README (WP05) states plainly that checks are a suggested post-commit
  step, not an automatic one, so a green commit is not mistaken for a green
  check.
- A normal Playwright run still never writes references; only
  `npm run test:refresh` creates or changes references/expectations.
- There is no hook bypass to document: `git commit` has nothing to bypass.
