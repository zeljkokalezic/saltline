# Decision Moment `01M962X7TA3MW8QXNJJQJY18Z6`

- **Mission:** `readable-game-modules-01M9613X`
- **Origin flow:** `plan`
- **Slot key:** `plan.architecture.minifier-idioms`
- **Input key:** `minifier_idioms`
- **Status:** `resolved`
- **Created:** `2026-12-06T16:27:33.578729+00:00`
- **Resolved:** `2026-12-06T16:28:25.281491+00:00`
- **Opened by:** `cli`
- **Other answer:** `false`

## Question

Formatting and renaming leave the minifier's syntax in place: !0 and !1 for true and false (1,086 places), comma-chained statements (1,472), a&&b() used as an if (278) and a?b():c() used as an if/else (60), void 0 for undefined (26). The spec says only formatting, module layout and names change. Should the mission also rewrite these into plain JavaScript?

## Options

- Names and formatting only, as the spec says: the minifier syntax stays; expanding it is a later decision
- Also a fixed list of proven-equivalent rewrites (!0/!1 to true/false, void 0 to undefined, comma-chained, && and ?: statements to separate statements and if/else), applied by script; the fidelity check accepts exactly these and the spec wording is amended
- Other

## Final answer

Also a fixed list of proven-equivalent rewrites (!0/!1 to true/false, void 0 to undefined, comma-chained, && and ?: statements to separate statements and if/else), applied by script; the fidelity check accepts exactly these and the spec wording is amended

## Rationale

_(none)_

## Change log

- `2026-12-06T16:27:33.578729+00:00` — opened
- `2026-12-06T16:28:25.281491+00:00` — resolved (final_answer="Also a fixed list of proven-equivalent rewrites (!0/!1 to true/false, void 0 to undefined, comma-chained, && and ?: statements to separate statements and if/else), applied by script; the fidelity check accepts exactly these and the spec wording is amended")
