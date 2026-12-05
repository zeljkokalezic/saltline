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

Spec Kitty rewrites only the orientation block above; this section survives regeneration.
Authoritative policy is `.kittify/charter/charter.yaml`. The rule IDs below point there.
Human-facing copy: README "Mission workflow". Keep the two in step.

Full mission, in order:

1. `git checkout -b feat/<mission-name> main`: branch from `main`, then create the mission while on
   the feature branch, never while `main` is checked out (SALT-009).
2. `/spec-kitty.specify` → `/spec-kitty.plan` → `/spec-kitty.tasks` (→ optional `/spec-kitty.analyze`).
   When specify runs `spec-kitty agent mission create`, always add `--topology lanes`: the feature
   branch alone is not enough (three-from-npm, 2026-12-05, came back `coord` without the flag).
3. Right after `mission create`, and again before the first implement claim, check
   `kitty-specs/<slug>/meta.json` says `"topology": "lanes"`. If it says `"coord"`, recreate the mission
   at once: delete the scaffold commit, the `kitty/mission-<slug>` coordination branch and the
   scaffold folder, then create again with `--topology lanes` (SALT-009).
4. `/spec-kitty.implement` and `/spec-kitty.review`, once per WP, in dependency order, until every WP is approved
5. `/spec-kitty.accept`: every FR must be recorded as passed. If it reports the acceptance matrix
   `pending`, record each FR with
   `spec-kitty agent mission acceptance-verdict --mission <slug> --criterion FR-NNN --result pass --verification-method <m> --evidence "<cite WP review/log>"`
6. `/spec-kitty.merge`: merges into the mission's target (the feature branch), not `main`
7. `/spec-kitty-mission-review`: write the report to `kitty-specs/<slug>/mission-review.md` and commit it
   on the feature branch. (The skill looks for the retrospective under `.kittify/missions/`; in this
   repo it is `kitty-specs/<slug>/retrospective.yaml`.)
8. `git fetch . feat/<mission-name>:main`, run while the primary checkout is still on the feature
   branch: fast-forwards `main` (no merge commit), so planning, acceptance, code and review all land.
   It fails with "refusing to fetch into branch ... checked out" if `main` is checked out anywhere;
   then use `git checkout main && git merge --ff-only feat/<mission-name>` instead. If you commit to the
   feature branch again after this, fast-forward again. Finish with `git checkout main`.

Rules that bite:
- Never commit `kitty-specs/` changes on a lane branch. If move-task refuses because the lane's
  kitty-specs differ from the planning branch, run this in the lane worktree, then retry move-task:
  `git restore --source feat/<mission-name> --staged --worktree -- kitty-specs/ && git commit -m "chore: remove planning artifacts from lane branch"`
- Owner playtest (SALT-002) is a human gate: a WP is done only after the owner playtests it or
  explicitly waives the playtest. Record only what the owner actually reported, and record any
  waiver with its reason.
- `npm run check` is the handoff gate (SALT-001). There is no CI. The only commit hook is
  Spec Kitty's generated `.git/hooks/pre-commit` ownership guard. It runs in warn mode (no
  `policy` override in `.kittify/config.yaml`): it prints `[spec-kitty guard] WARNING` lines and
  never blocks, and it runs no tests, lint or build.
