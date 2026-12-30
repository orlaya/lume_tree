//! Tree-sitter has no idea that a keyword is also a perfectly good name,
//! so every rule that takes a name has to be told. These lists are on
//! their own as rules all over the grammar need them, and missing one
//! only shows up when somebody calls a field `match`.
//!
//! Keywords that start a declaration aren't in here, `scanner.c` has those.
//! Partway along a line they're only ever an `identifier` already.

// @ts-check

// Highlight-only stubs, see `future_keyword`.
export const FUTURE_KEYWORDS = [
   'otherwise',
   'return',
   'yield',
   'match',
   'when',
   'else',
   'or',
   'component',
   'repeat',
   'while',
   'until',
   // The one without a name, `cue { ... }`. One that's declared comes from
   // `scanner.c`, and right before a `.` or `::` it's a name, see `reference`.
   'cue',
   // Only reserved, Lume has no use for them.
   'if',
   'and',
   'not',
]

// Every keyword that can also be used as an ordinary name, where a name is
// clearly what's meant. Any new keyword needs to end up in here too, unless
// it's one of the `externals`, as those are already names everywhere else.
export const KEYWORDS_AS_NAMES = [
   ...FUTURE_KEYWORDS,
   'for',
   'maybe',
   'required',
   'satisfies',
   // Only a keyword in an import, `{ Can as BasisCan }` and `basis as base`.
   'as',
]

// A generic can be called any of them too, `struct Holds<match>`, apart
// from what marks a type, as `value: maybe` is always the marker.
export const KEYWORDS_AS_GENERICS = KEYWORDS_AS_NAMES.filter(
   keyword => keyword !== 'maybe' && keyword !== 'required',
)
