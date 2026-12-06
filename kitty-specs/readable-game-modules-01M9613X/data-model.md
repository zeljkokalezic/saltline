# Data Model: Readable game modules

This mission has no runtime data model change: game state, settings keys and the test hooks are
untouched. The entities below are the artefacts the restructure pipeline and the fidelity check work on.

## Entities

### Reference module
- **What**: the generated module, re-derived in memory from `c27501f:index.html` by
  `scripts/derive-game-module.mjs`.
- **Fields** (`tests/fixtures/game-reference.json`):
  - `source_commit`: `c27501f`;
  - `sha256`: `b9d0e929380f029c9667f2e279045e2fee7f329eb5496010a19b8b56da9d92e9`;
  - `bytes`: 698388;
  - `statements`: 544 (IIFE body).
- **Invariant**: the derived bytes hash to `sha256`, or the check fails closed with exit 2.

### Game source
- **What**: the hand-maintained files under `src/game/**`. The entry is `src/game/saltline.js` (C-010).
- **Relationships**: the entry imports subsystem modules, and the modules import each other and `three`.
- **Invariants**:
  - linked in ES-module evaluation order, the game source is alpha-equivalent to the reference after
    rewrite normalisation (FR-006);
  - it is formatted (`biome format` reports nothing);
  - lint is clean (NFR-008);
  - each file has at most 2,000 lines unless it is a listed data or shader file (NFR-007).

### Subsystem module
- **Fields**: path, the subsystem it covers (as listed in the README), its exports and its imports.
- **Invariants**:
  - only the forms in contracts/game-source.md are used;
  - each top-level binding is written only inside its declaring module;
  - the non-function statements form a contiguous run of the reference order.

### Linked program
- **What**: the derived, never-stored concatenation of module bodies in depth-first post-order from the
  entry. Imports are dropped, `export` is unwrapped, and each module appears once.
- **Invariant**: its non-function statements equal the reference's non-function statements in order. Its
  function declarations match the reference's as a set.

### Binding
- **Identity**: the declaring identifier node in a given file version, written as
  `<file>:<line>:<column>:<name>`, plus its scope and kind (`var`, `lexical`, `function`, `param`, `catch`,
  `class`, `import`).
- **Reference name**: the minified name of the reference binding it maps to (known from the fidelity map).
- **Invariants**:
  - one-to-one with reference bindings;
  - names are descriptive, or on the conventional list (NFR-006). A minified name that is on the list counts
    only when accepted: an `i`/`j`/`k` `for` loop counter, or an entry in the kept-names record;
  - never a property name, string or shader text (FR-005).

### Name map (transient)
- **What**: the input to `rename-bindings.mjs`: `{ file, sha256, renames: [{ at: "<line>:<column>",
  from, to }] }`.
- **Invariants**:
  - `sha256` matches the file being renamed;
  - every `at`/`from` pair names a declaring identifier;
  - `to` is a valid, non-reserved identifier that causes no capture.
- **Lifecycle**: written by the agent, applied once, and not committed.

### Layout
- **What**: `scripts/restructure/layout.json`, a list of modules, each with `path`, `covers` and
  `statements` (reference index ranges and moved function names).
- **Invariant**: every statement is assigned exactly once, and the split refuses any layout that would
  break the rules in R4.

### Listed rewrite
- **Values**: `R1-bool` (`!0`/`!1`), `R2-undefined` (`void 0`), `R3-sequence`, `R4-and`, `R5-conditional`.
  See contracts/syntax-rewrites.md.
- **Invariant**: none of the input forms remains in the game source (US1 scenario 5).

### Conventional names list
- **What**: `tests/fixtures/conventional-names.json` (`{ "names": [...] }`, at most 20 entries), mirrored
  in the README.

### Kept-names record
- **What**: `tests/fixtures/kept-names/<scope>.json`, each `{ "accepted": [ { "ref", "name", "role" } ] }`.
  There is one file per naming scope (`top-level`, `entry`, `core`, `input`, `audio`, `render`, `world`, `props`,
  `actors`, `player`, `weapons`, `ui`), written only by the WP that names that scope; WP16 may edit any of them.
  WP02 reads the directory.
- **Invariants**: `ref` is the pinned reference offset of a declaring identifier whose reference name is
  `name`; `name` is on the conventional list; `role` says why the short name is idiomatic; no `ref` twice
  across all files;
  no stale entry once names are enforced (contracts/fidelity-check.md "The name report").

### Fidelity finding
- **Fields**:
  - `kind`: one of `node-type`, `literal`, `operator`, `property-key`, `declaration-kind`,
    `binding-map`, `free-name`, `order`, `missing`, `extra`, `module-form`, `cross-module-write`,
    `listed-form-left`, `unrenamed`, `kept-conventional`;
  - `file`, `line`, `column` (source side);
  - `referenceOffset` (reference side);
  - `expected`, `actual`;
  - `message`.
- **Rule**: a check run passes only with zero findings of every kind except `unrenamed` and
  `kept-conventional`. Those two (and stale kept-names entries) are reported as progress until the
  binding-name test is enabled, and then they fail too.

## Pipeline stages (state transitions of the game source)

```mermaid
stateDiagram-v2
  [*] --> Generated: today (046af36)
  Generated --> Formatted: IC-04 biome format, header replaced
  Formatted --> Rewritten: IC-05 rewrite-syntax.mjs
  Rewritten --> TopLevelNamed: IC-06 rename-bindings.mjs (single file)
  TopLevelNamed --> Split: IC-07 split-modules.mjs + layout.json
  Split --> FullyNamed: IC-08 rename-bindings.mjs per module group
  FullyNamed --> HandMaintained: IC-11/IC-12 docs, evidence, owner gates
```

Every transition has the same gate: the fidelity check reports zero blocking findings and
`npm run check` exits 0, with no reference, expectation or fixture changed. The regeneration-equality test
holds only in `Generated`, and is retired in the transition to `Formatted`.
