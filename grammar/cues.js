//! `cue` with a name, and `need`. Both only count without any indentation,
//! see `scanner.c`, as neither can be inside anything else.
//!
//! A `cue { ... }` without a name isn't in here. It's a `future_keyword`
//! with an `object` after it, the same as a `match`.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

import { startsWith } from './helpers.js'

/** @type {Record<string, RuleBuilder<string>>} */
export const cues = {
   // cue load_order(id: OrderId)
   // What it gives back and its body are left out, the same as a function's.
   cue_declaration: $ =>
      prec.right(
         seq(
            startsWith($, 'cue', $._line_cue, $._next_cue),
            optional(
               seq(
                  field('name', $.identifier),
                  optional($.type_parameters),
                  optional($.parameters),
               ),
            ),
         ),
      ),

   // need database: DatabaseConnection
   need_declaration: $ =>
      prec.right(
         seq(
            startsWith($, 'need', $._line_need, $._next_need),
            optional(
               seq(
                  field('name', $.identifier),
                  optional(
                     seq(
                        ':',
                        optional(
                           seq(
                              field('type', $._type_or_generic),
                              repeat($.check),
                              repeat($.type_alternative),
                           ),
                        ),
                     ),
                  ),
               ),
            ),
         ),
      ),
}
