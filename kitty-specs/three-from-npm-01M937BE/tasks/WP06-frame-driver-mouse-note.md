---
work_package_id: WP06
title: Frame-driver mouse note (planning branch)
dependencies: []
requirement_refs:
- FR-014
planning_base_branch: feat/three-from-npm
merge_target_branch: feat/three-from-npm
branch_strategy: Planning artifacts for this mission were generated on feat/three-from-npm. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/three-from-npm unless the human explicitly redirects the landing branch.
subtasks:
- T030
- T031
- T032
phase: Phase 3 - Evidence and docs
history:
- at: '2026-12-05T14:15:37Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: scribe-sally
authoritative_surface: kitty-specs/behaviour-safety-net-01M8YJY4/
create_intent: []
execution_mode: planning_artifact
model: ''
owned_files:
- kitty-specs/behaviour-safety-net-01M8YJY4/data-model.md
- kitty-specs/behaviour-safety-net-01M8YJY4/contracts/frame-driver.md
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP06 – Frame-driver mouse note (planning branch)

## ⚡ Do This First: Load Agent Profile

Use the `/ad-hoc-profile-load` skill to load the agent profile named in the frontmatter, and follow its
guidance before you read the rest of this prompt.

- **Profile**: `scribe-sally`
- **Role**: `implementer`
- **Agent/tool**: `claude`

If no profile is specified, run `spec-kitty agent profile list` and pick the best match for this work
package's `task_type` and `authoritative_surface`.

---

## Branch Strategy

- **Planning branch and merge target**: `feat/three-from-npm`.
- **This WP is a planning artifact.** Both files are under `kitty-specs/`, which must **never** be committed on a
  lane branch (project rule in `.claude/CLAUDE.md`, "Rules that bite"). Work in the **primary checkout on
  `feat/three-from-npm`**, not in a lane worktree. If `spec-kitty agent action implement WP06` prints a lane
  worktree path anyway, stop and ask the owner before committing anything there.
- Stage the two files by name.

---

## ⚠️ IMPORTANT: Review Feedback

Check `review_ref` in the event log (`spec-kitty agent status`) and the Activity Log below. If this WP came back
from review, address every item and log what you changed.

---

## Objectives & Success Criteria

Close DRIFT-1 from `kitty-specs/behaviour-safety-net-01M8YJY4/mission-review.md` (FR-014): the safety-net
mission's data model and frame-driver contract describe mouse events as normal replay inputs. They don't say
that **synthetic mouse events have no effect under the frame driver**. A future replay author could write mouse
steps that silently do nothing.

Done means:

- both documents carry a short, accurate note, consistent with the README "Replays" section;
- one commit on `feat/three-from-npm` touches only these two files;
- no other text in either document changes.

## Context & Constraints

The authoritative explanation is in `README.md` § "Replays":

> Inputs are **keyboard only**. Synthetic mouse events have no effect under the driver: the game reads the
> mouse only under pointer lock, and a click's lock request falls back to drag mode after a 1200 ms real-time
> timeout, which is not repeatable under frame stepping. The game's own bindings cover the same actions —
> `ArrowLeft`/`ArrowRight` or `J`/`L` turn, `ArrowUp`/`ArrowDown` or `I`/`K` look, `Enter` fires.

The passages to annotate:

- `kitty-specs/behaviour-safety-net-01M8YJY4/data-model.md`: the InputEvent table, where `type` includes
  `"mousedown" | "mouseup" | "mousemove"` and the rows `button` and `dx`, `dy`. The invariant line below the
  table mentions "fire (`mousedown` button 0, `Enter`)".
- `kitty-specs/behaviour-safety-net-01M8YJY4/contracts/frame-driver.md`: the helper table row
  `input(page, event)`, "Dispatches one InputEvent on `window` and `document` (keys) or the canvas (mouse)".

This is a documentation-only fix to a completed mission's artifacts. Don't change the schema (the mouse event
types stay valid, because the driver still dispatches them). Just say they have no effect in the game under
frame stepping.

## Subtasks & Detailed Guidance

### Subtask T030 – Note in `data-model.md`

Directly below the InputEvent table's invariant line, add a note block:

```markdown
> **Mouse events have no effect under the frame driver** (added by three-from-npm-01M937BE, FR-014; DRIFT-1).
> The driver dispatches them, but the game reads the mouse only under pointer lock, and a click's lock
> request falls back to drag mode after a 1200 ms real-time timeout, which frame stepping cannot reproduce.
> Write replays with keyboard input only: `ArrowLeft`/`ArrowRight` or `J`/`L` turn, `ArrowUp`/`ArrowDown` or
> `I`/`K` look, `Enter` fires. See README "Replays".
```

Also adjust the invariant's "(`mousedown` button 0, `Enter`)" to read "(`Enter`; `mousedown` has no effect, see
note)", so the invariant doesn't imply that mouse fire works. This is the only edit to existing text.

### Subtask T031 – Note in `contracts/frame-driver.md`

1. In the helper table, keep the `input(page, event)` row's description and append: " Mouse events are
   dispatched but have **no effect** in the game under frame stepping (see note below)."
2. Below the table, add the same note block as T030, worded for the contract reader.

### Subtask T032 – Commit on the planning branch

```bash
git branch --show-current          # must print feat/three-from-npm (primary checkout)
git add kitty-specs/behaviour-safety-net-01M8YJY4/data-model.md kitty-specs/behaviour-safety-net-01M8YJY4/contracts/frame-driver.md
git commit -m "docs(behaviour-safety-net-01M8YJY4): mouse events have no effect under the frame driver (DRIFT-1)"
```

Add the attribution trailer the session requires. Then check: `git show --stat HEAD` lists exactly these two
files. The pre-commit ownership guard may print `[spec-kitty guard] WARNING` lines. They're advisory in this
repo (warn mode) and don't block.

## Definition of Done

- [ ] T030–T032 done and marked done.
- [ ] Both notes present and consistent with README "Replays"; no other text changed except the one invariant
  wording.
- [ ] One commit on `feat/three-from-npm` with exactly the two files.
- [ ] **SALT-002**: documentation only. Ask the owner for an explicit playtest waiver and record it.

## Reviewer Guidance

- `git show <commit>` shows only the two files, with additions plus the single invariant rewording.
- The note's facts match README "Replays" word for word on the key points (pointer lock, 1200 ms timeout,
  keyboard alternatives).
- The commit is on `feat/three-from-npm`, not a `kitty/mission-…-lane-*` branch.

## Activity Log

- 2026-12-05T14:15:37Z – system – Prompt generated via /spec-kitty.tasks
- 2026-12-05T14:26:24Z – claude – SALT-002 playtest waiver (blanket, granted by the owner 2026-12-05 before implementation; owner's message verbatim: "givr yjr blanket waiver", meaning "give the blanket waiver"). Scope: WP01, WP02, WP03, WP05, WP06. Reason: these WPs change nothing players receive (checks, tooling, an unused dependency, the unwired generated module, evidence and docs). WP04, the swap, keeps its owner playtest. The waiver lapses for this WP if its implementation ends up changing player-facing output; then ask the owner again.
