# Contract: the game source after the mission

Covers FR-001, FR-002, FR-003, FR-005, FR-009, FR-011, NFR-006, NFR-007, NFR-008 and C-010.

## Layout

- The entry is `src/game/saltline.js` (C-010). `index.html` keeps
  `<script type="module" src="./src/game/saltline.js">`.
- The entry contains a header comment, its imports in evaluation order, then the boot statements.
- Subsystem modules live under `src/game/<area>/<name>.js`, split along the original source-module
  boundaries (research.md R1). The README lists every module and what it covers.
- Each file has at most 2,000 lines. Data and shader files are exempt, and each exempt file is listed in
  the README with its reason (NFR-007).

## Allowed module forms

Only these forms are allowed; anything else is a `module-form` fidelity finding:

- `import * as THREE from 'three';`
- `import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';`
- `import { a, b } from './relative/path.js';`, where the imported names equal the exported names (no
  `as`);
- `export function f() {}`, `export var/let/const …`, `export class C {}`.

The following are not allowed: default exports, `export { … }` lists, re-exports, `import()`, bare
specifiers other than the two above, and import attributes.

## Header (replaces "GENERATED … do not edit")

```js
// Saltline game entry. Hand-maintained source, de-minified from the generated module
// (kitty-specs/readable-game-modules-01M9613X). `npm run check:fidelity` proves the source still equals
// the original game apart from names, formatting, module layout and the listed syntax rewrites.
```

## Names

- Every binding has a descriptive name in lowerCamelCase. Classes and constructor functions use
  UpperCamelCase. Constants keep the same case style; the mission does not introduce SCREAMING_CASE.
- The only exceptions are the names in `tests/fixtures/conventional-names.json` (at most 20), used only
  where idiomatic. A minified name that happens to be on that list is kept only when it is an `i`/`j`/`k`
  `for` loop counter or is recorded with its role in `tests/fixtures/kept-names/<scope>.json`; otherwise it is
  renamed (contracts/fidelity-check.md "The name report").
- Property names, string contents, shader text, URL setting names, the `localStorage` keys, element ids
  and classes, and the `window.__*` hooks never change (FR-005).

## Comments (FR-009 and readability)

- **No effect today** (Melee bindings, `Q`, unused functions and values):
  `// No effect today: <what> (kept by DM-01M961YTJ7TJ050C6307VR302Z; removal is a later decision).`
- **Developer-only URL setting**: `// Developer-only URL setting: <what it does>.`
- **Optional** short comments explaining a subsystem or an unusual construct. Comments never change code.
- Where lint flags an unused binding and the rule stays on for `src/game/**`, use the `biome-ignore`
  comment as the marker: `// biome-ignore lint/correctness/noUnusedVariables: no effect today, kept by
  DM-01M961YTJ7TJ050C6307VR302Z`.

## Lint and format

- `biome.json` `files.includes` gains `src/game/**`. An `overrides` entry for `src/game/**` turns off only
  the rules recorded in IC-04, each with a reason. The README carries the same list.
- `npm run lint` reports 0 warnings and 0 errors (NFR-008). `npm run format` changes nothing, and leaves
  the fidelity check green.

## Editing after the mission

- The game is edited by hand. The generator is no longer run to produce game source.
- The fidelity check stays in `npm run check`, so any behaviour change fails it. The first mission that
  changes behaviour on purpose must retire or re-base the check as an explicit decision (README).
