# Contract: refresh protocol (RISK-1)

**Covers**: FR-008, FR-009, FR-010, FR-011; spec User Story 3. Source: behaviour-safety-net mission review RISK-1.

A **refresh** is any change to:

- `tests/visual/__screenshots__/*.png`;
- `tests/replays/*.json` (`expect` or `recordedWith`);
- `tests/fixtures/render-stats.json`.

It is usually done with `npm run test:refresh` or a `*_REFRESH=1` mode.

## Rules

1. **Movement replay is never refreshed in this mission.** `tests/replays/movement.json` stays byte-identical to
   `main`. If the movement replay fails, it is a defect: stop and report it to the owner (FR-011), and don't
   refresh.
2. **No refresh in a swap commit.** A commit that changes how three.js is supplied (`package.json` dependency,
   lockfile, generator, generated module, `index.html` script tag, or removal of `public/game/saltline.js`)
   contains **no** refresh file. A refresh is its own commit, with a message starting
   `test(refresh): ` and naming the owner's sign-off.
3. **Screenshots are never refreshed together with replays.** Screenshot refreshes and firing-replay or stats
   refreshes are separate commits. Run `npx playwright test --project visual --update-snapshots` for
   screenshots only. Do **not** use `npm run test:refresh`, because it refreshes both.
4. **Inspection before refresh.** For each failing scene or value, the agent records in the WP Activity Log:
   - the run;
   - the paths of the actual, reference and diff images from `test-results/` (or the expected and actual
     values);
   - what differs, where and how much (pixel count or value delta);
   - the agent's assessment of the cause.
5. **Owner sign-off.** The owner looks at the images or values and approves in their own words. The Activity
   Log quotes the approval verbatim with its date. Without that quote there is no refresh.
6. **After a refresh**: the full check runs green, and the 10-run stability runs (NFR-001/NFR-002) are repeated
   for the refreshed project.

## Reviewer checks

- `git log -p --stat` for the mission: no commit touches both a swap path (rule 2) and a refresh path.
- `git diff main -- tests/replays/movement.json` is empty.
- Each `test(refresh): ` commit has a matching Activity Log entry with an inspection and a verbatim sign-off.
