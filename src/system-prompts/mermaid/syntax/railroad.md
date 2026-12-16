# Railroad — `railroad-beta` (also `railroad-ebnf-beta`, `railroad-abnf-beta`, `railroad-peg-beta`)
Use for: syntax/grammar diagrams — how a command, literal, URL or language construct is written.
Pick the header that matches the notation the user has; default to `railroad-beta`.

## Syntax (`railroad-beta`)
- Optional `title Text`, `accTitle: …`, `accDescr: …` right after the header, before any rule.
- Rule: `name = expression;` — name is letters, digits, `_`, `-`. Every rule ends with `;`; may span lines.
- Expressions (lowercase function calls, nest freely):
  `terminal("+")` literal box · `nonterminal("expr")` reference box · `special("any digit")` note ·
  `sequence(a, b, …)` · `choice(a, b, …)` · `optional(a)` · `zeroOrMore(a)` · `oneOrMore(a)`.
- Strings use `"…"` or `'…'`; `\"` escapes a quote. Comments: `%%` or `/* … */`.

## Other notations (each rule still ends with `;`)
- EBNF `railroad-ebnf-beta`: `expr = term , { ("+" | "-") , term } ;` — `=` or `::=`, `|` choice, `,` or space sequence, `[ ]` optional, `{ }` repeat, `( )` group, postfix `?` `*` `+`, `a - b` except, `? text ?` special, `(* comment *)`. Bare words are rule references.
- ABNF `railroad-abnf-beta`: `digits = 1*DIGIT;` — `/` choice, space sequence, `[ ]` optional, `*x` `1*x` `2*4x` `3x` repeats, `%x30-39` `%d13.10` values, `"…"` only.
- PEG `railroad-peg-beta`: `Number <- Digit+ ("." Digit+)?;` — `<-`, `/` ordered choice, space sequence, `?` `*` `+`, `&x` `!x` lookahead, `.` any char, `#` comment.

## Pitfalls
- Missing final `;` fails in all four forms.
- `railroad-beta` needs function calls: `sequence(terminal("a"), nonterminal("b"))`, never bare `"a"` or `b`.
- `optional`/`zeroOrMore`/`oneOrMore` take one argument: wrap more in `sequence(…)`.
- Capitalised calls fail: `sequence`, not `Sequence`. `::=` is EBNF-only.
- ABNF: `;` starts a comment, so nothing may follow the closing `;` on its line. No `'…'`, `|`, `,`, `=/`; names use letters, digits, `-` only.
- PEG: no `[0-9]` classes — write `Digit <- "0" / "1" / …;`. Use `/`, not `|`.
- `title` must come before the first rule.

## Example
```mermaid
railroad-beta
  title JSON number
  number = sequence(optional(terminal("-")), nonterminal("int"), optional(nonterminal("frac")));
  int = choice(
    terminal("0"),
    sequence(nonterminal("digit1-9"), zeroOrMore(nonterminal("digit")))
  );
  frac = sequence(terminal("."), oneOrMore(nonterminal("digit")));
  digit = special("any digit 0-9");
```
