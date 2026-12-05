<!-- spec-kitty:orientation -->
**Spec Kitty v3.2.7** — project: unknown (healthy)

Two usage patterns:
- **Full mission** (spec → plan → tasks → implement → review → merge):
  trigger: "spec out", "create a mission", "write a spec", "plan this"
  → run `/spec-kitty.specify`
- **Lightweight dispatch** (ad-hoc fix, question, or advice — no mission created):
  trigger: "hey spec kitty", "use spec kitty to", "spec kitty <anything>"
  → **ALWAYS run `spec-kitty dispatch "<request verbatim>"` — do NOT answer directly.**
  If you know the right profile, pass it to skip routing:
  `spec-kitty dispatch "<request verbatim>" --profile <profile-id>`
  Reason: `spec-kitty dispatch` loads governance context, routes the request,
  and opens the Op. Skipping it produces ungoverned, untracked responses.
  After finishing the work, close the Op with the command printed in the capsule
  (`spec-kitty profile-invocation complete --invocation-id <id> --outcome <done|failed|abandoned>`).
<!-- /spec-kitty:orientation -->

## Saltline mission workflow (project notes, outside the generated block)

Full mission, in order (human-facing copy: README "Mission workflow"):

1. `git checkout -b feat/<mission-name> main`: create missions from a feature branch, never on `main`.
2. `/spec-kitty.specify` → `/spec-kitty.plan` → `/spec-kitty.tasks` (→ optional `/spec-kitty.analyze`)
3. `/spec-kitty.implement` and `/spec-kitty.review`, once per WP, until all WPs are approved
4. `/spec-kitty.accept`: if it reports the acceptance matrix `pending`, record each FR with
   `spec-kitty agent mission acceptance-verdict --mission <slug> --criterion FR-NNN --result pass --verification-method <m> --evidence "<cite WP review/log>"`
5. `/spec-kitty.merge`: merges into the mission's target (the feature branch), not `main`
6. `git fetch . feat/<mission-name>:main`: fast-forward `main` (no merge commit), so planning, acceptance and code all land
7. `/spec-kitty-mission-review`: write the report to `kitty-specs/<slug>/mission-review.md` and commit it

Rules that bite:
- Never commit `kitty-specs/` changes on a lane branch. If move-task refuses because the lane's
  kitty-specs differ from the planning branch: `git restore --source feat/<mission-name> --staged --worktree -- kitty-specs/` in the lane worktree, commit, retry.
- Owner playtest (SALT-002) is a human gate: record only what the owner actually reported.
- `npm run check` is the handoff gate; commits run no checks (no hook, no CI).
