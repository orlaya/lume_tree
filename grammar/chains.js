//! Declaring a chain. Using one is an ordinary `reference`, in `values.js`.
//!
//! The body has its own rules instead of sharing the ones for values, as a
//! plain name in here is a step. That includes `many`, `each` and `either`,
//! only `highlights.scm` knows they're keywords. As real ones they'd cut
//! off any unclosed bracket with that word in it, even outside a chain.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

import { startsWith } from './helpers.js'

/** @type {Record<string, RuleBuilder<string>>} */
export const chains = {
   // chain index(name: String) { ... }
   // chain partial IndexType { ... }
   chain_declaration: $ =>
      prec.right(
         seq(
            startsWith($, 'chain', $._line_chain, $._next_chain),
            optional('partial'),
            optional(
               seq(
                  field('name', choice($.identifier, $.type_identifier)),
                  optional($.parameters),
               ),
            ),
            optional($.chain_body),
         ),
      ),

   // --> maybe many where(column: Column) { ... }
   // | is_not_null --> its(status: StatusOf(column))
   // otherwise(status: StatusOf(column))
   chain_body: $ =>
      prec.right(
         seq(
            '{',
            repeat(
               choice(
                  $._chain_step,
                  'otherwise',
                  'or',
                  $.chain_match,
                  $.type_identifier,
                  $.parameters,
                  $.chain_body,
                  ',',
                  /\r?\n/,
               ),
            ),
            optional('}'),
         ),
      ),

   // --> SortDirection
   // --> maybe many SortDirection
   // A name with capitals is a partial if there's something before it on the
   // line. At the start of one it's a type that's being matched on, as in
   // `NullableColumn --> ...`.
   _chain_step: $ =>
      prec.right(
         seq(
            choice('-->', '|', 'maybe', alias($.identifier, $.step_name)),
            optional(alias($.type_identifier, $.partial_name)),
         ),
      ),

   // The name after it is what's being matched on, not a step.
   chain_match: $ => prec.right(seq('match', optional($.identifier))),
}
