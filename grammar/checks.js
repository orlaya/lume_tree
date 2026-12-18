//! Checks are apart from types as they're never part of one, they belong to
//! the field or `type` that has the type. They're also the only rules that
//! carry on over a newline, with some help from `scanner.c`.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

import { KEYWORDS_AS_NAMES } from './keywords.js'

/** @type {Record<string, RuleBuilder<string>>} */
export const checks = {
   // .min(1, 'Needs something to watch')
   // Chained onto the type of a field or a `type`, on the same line or on
   // the lines below. Any name is accepted, what's a real check isn't up
   // to the highlighting. Everything after the dot can still be missing.
   check: $ =>
      prec.right(
         seq(
            repeat($._chain_newline),
            '.',
            optional(field('name', $._check_name)),
            optional($.check_arguments),
         ),
      ),

   // The same, for where a dot on the same line would be something else.
   _check_below: $ =>
      prec.right(
         seq(
            repeat1($._chain_newline),
            '.',
            optional(field('name', $._check_name)),
            optional($.check_arguments),
         ),
      ),

   _check_name: $ =>
      choice(
         alias($.identifier, $.check_name),
         alias(choice(...KEYWORDS_AS_NAMES), $.check_name),
      ),

   // .within([species.org_id])
   check_arguments: $ =>
      prec.right(seq('(', repeat($._body_item), optional(')'))),
}
