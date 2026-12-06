# Contract: the listed syntax rewrites (FR-015)

Owner decision: DM-01M962X7TA3MW8QXNJJQJY18Z6. The equivalence proofs are in research.md R2. These are
the only syntax changes allowed in this mission.

Each rewrite has an exact input form and one canonical output form. `scripts/restructure/rewrite-syntax.mjs`
emits exactly the canonical form, and `scripts/game-fidelity.mjs` normalises both sides to it.

## The rewrites

| ID | Input form (AST) | Position | Canonical output | Precondition |
|---|---|---|---|---|
| R1-bool | `UnaryExpression(!, Literal 0)` / `(!, Literal 1)` | any expression | `Literal true` / `Literal false` | none |
| R2-undefined | `UnaryExpression(void, Literal 0)` | any expression | `Identifier undefined` | `undefined` resolves to no binding at that point (scope analysis) |
| R3-sequence | `ExpressionStatement(SequenceExpression[e1..en])` | statement | `e1; …; en;` spliced into the enclosing statement list. As the sole body of `if`/`else`/`for`/`for-in`/`for-of`/`while`/`do`: `{ e1; …; en; }` | not the body of a `LabeledStatement` (left unchanged) |
| R4-and | `ExpressionStatement(LogicalExpression(&&, a, E))` | statement | `if (a) { S(E) }` | none |
| R5-conditional | `ExpressionStatement(ConditionalExpression(a, B, C))` | statement | `if (a) { S(B) } else { S(C) }`; when `S(C)` is exactly one `IfStatement`, `else <that if>` (`else if`) | none |

`S(X)` is the statement expansion of the expression `X`, applied recursively. A sequence becomes several
statements, `&&` becomes `if`, `?:` becomes if/else, and anything else becomes `X;`. R1 and R2 also apply
inside every expression produced.

Examples:

```js
// input (minified)                         // canonical output
n&&(a=1,b());                               if (n) { a = 1; b(); }
x?y():z?w():v();                            if (x) { y(); } else if (z) { w(); } else { v(); }
for(;;)i++,j--;                             for (;;) { i++; j--; }
f(!0,void 0);                               f(true, undefined);
```

## Not rewritten

The following forms stay exactly as they are:

- `a || E;` and `a ?? E;` as statements;
- `void <anything but 0>`;
- `!<anything but 0 or 1>`;
- sequences outside statement position (`for` headers, `return a, b`, arguments, arrow bodies);
- `var`;
- assignments inside expressions;
- `1/0`;
- numeric and string raw forms (the formatter normalises these; the check compares values);
- shader and template text.

## Fail-closed rules for the script

- Refuse R2 at any site where `undefined` is bound, and report it.
- Refuse to touch a statement carrying a comment inside the rewritten range. Report it for hand handling,
  because comments could otherwise be lost.
- After rewriting, re-parse the file and run `listedFormsLeft`. Any remaining listed form fails the run,
  unless it falls under an exception above.
- Write the file atomically, then run `biome format --write` on that file only.
