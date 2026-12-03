# Contract: pre-commit hook

File `.githooks/pre-commit` (POSIX `sh`, executable). Activated per clone with
`npm run hooks:install` (`git config core.hooksPath .githooks`).

Order:
1. List staged paths (`git diff --cached --name-only --diff-filter=ACMR`).
2. If every path is under `kitty-specs/` or `.kittify/` → exit 0 immediately (< 1 s; Spec Kitty bookkeeping).
3. If `node_modules/.bin/biome` is missing (e.g. a Spec Kitty lane worktree without an install) → print `pre-commit: dependencies not installed here; skipping checks (run npm ci --ignore-scripts)` and exit 0.
4. Run `biome check` on the staged owned files (Biome's own excludes apply). On failure print the problems and `run: npm run format` and exit 1.
5. Run `npm test` (Vitest). On failure exit 1.
6. Exit 0. Target < 10 s (NFR-006).

Does not run the build, boot check, screenshots or replays — `npm run check`
remains the handoff gate (SALT-001). `git commit --no-verify` bypasses the
hook; emergency use only (SALT-008).
