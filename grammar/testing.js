//! `unit` and `snap`. What's in their braces is an ordinary `object`, so
//! anything that works in a function's body works in a test too.
//!
//! That makes `equals`, `matches` and `contains` plain names to the
//! grammar, only `highlights.scm` knows they're keywords. `equals` is a
//! step in a chain as well, and any of them could be a function's name.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

/** @type {Record<string, RuleBuilder<string>>} */
export const testing = {
   // unit parse_seed { ... }
   // unit 'array shape' { ... }
   unit_declaration: $ =>
      prec.right(
         seq(
            alias($._line_unit, 'unit'),
            optional(testName($)),
            optional($.object),
         ),
      ),

   // snap render_user capture render_user('Example')
   // snap render_user { ... }
   // What's captured isn't part of the declaration, it's picked up as a
   // value. Nowhere else allows `capture`, so it's still an ordinary name.
   snap_declaration: $ =>
      prec.right(
         seq(
            alias($._line_snap, 'snap'),
            optional(testName($)),
            optional(choice('capture', $.object)),
         ),
      ),
}

//
//
//

/**
 * What a test is called: the thing it's testing, or a description.
 *
 * @param {GrammarSymbols<string>} $
 */
function testName($) {
   return field('name', choice($.identifier, $.type_identifier, $.string))
}
