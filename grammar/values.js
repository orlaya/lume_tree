//! Everything written on the right of an `=`, or inside a function. It's
//! loose on purpose: a body is a pile of things in any order, rather than
//! real expressions. The syntax is still being sketched, and this way an
//! idea that's half typed or new to the grammar only loses its own
//! colours, not everybody else's.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

import { startsWith } from './helpers.js'
import { KEYWORDS_AS_NAMES } from './keywords.js'

/** @type {Record<string, RuleBuilder<string>>} */
export const values = {
   // const species_columns = { ... } satisfies Columns
   const_declaration: $ =>
      prec.right(
         seq(startsWith($, 'const', $._line_const, $._next_const), binding($)),
      ),

   // editable basket = Array<Item>()
   editable_declaration: $ =>
      prec.right(
         seq(
            startsWith($, 'editable', $._line_editable, $._next_editable),
            binding($),
         ),
      ),

   // Inside a body there's no `export`. One that turns up is the start of the
   // next declaration, after a body that hasn't been closed yet.
   _local_const: $ =>
      prec.right(seq(alias($._line_const, 'const'), binding($))),
   _local_editable: $ =>
      prec.right(seq(alias($._line_editable, 'editable'), binding($))),

   //
   //
   //

   _value: $ =>
      choice(
         $.string,
         $.number,
         $.reference,
         $.spread,
         $.list,
         $.object,
         $.arguments,
         $.value_operator,
         $.future_keyword,
      ),

   // There can't be a `>>` in here, it would swallow the end of
   // `Pairs<String, Array<String>>`.
   value_operator: $ => choice('=', '*', '/', '+', '-', '|', '<', '>'),

   // (seeds| cost * seeds)
   // Having no space before it is all that makes it a lambda, `(a | b)` has
   // an ordinary `|`. It's allowed in any body, as it would cut off a list
   // like `([a|b])` otherwise, but only counts as one in parentheses.
   lambda_pipe: $ => token.immediate(prec(1, '|')),

   // This `::` is one without a name in front, any other is part of the
   // `reference`. It's only in here as a second one in an import is meant to
   // look broken.
   // Annotations need their `#` in here, a bare `default` is more likely to
   // be a name.
   _body_item: $ =>
      choice(
         $._value,
         $.satisfies,
         $.lambda_pipe,
         '::',
         $.key,
         alias($._local_const, $.const_declaration),
         alias($._local_editable, $.editable_declaration),
         $.future_for_each,
         $.attribute,
         '-->',
         '->',
         'maybe',
         ',',
         /\r?\n/,
      ),

   list: $ => prec.right(seq('[', repeat($._body_item), optional(']'))),

   // Also the body of a function, or the arms of a `match`.
   object: $ => prec.right(seq('{', repeat($._body_item), optional('}'))),

   // Also plain grouping, and `(seeds| ...)`.
   arguments: $ => prec.right(seq('(', repeat($._body_item), optional(')'))),

   key: $ => seq($._field_name, ':'),

   // ...base.created_columns
   // On its own it's the rest of a list, `[Db.Text, ...]`.
   spread: $ => prec.right(seq('...', optional($.reference))),

   //
   //
   //

   // species.latin_name
   // Db.Required('Latin species is required')
   // index('name').unique(species.latin_name).is_null.its(...)
   // A name after a dot belongs to what's before it, until something has
   // been called or the line has ended. After that they're all steps, which
   // is the only way to tell `.is_null` apart from `.latin_name`.
   // `cue` is only a name with a `.` or `::` right after it, `cue.err(...)`.
   reference: $ =>
      prec.right(
         seq(
            choice(
               $.identifier,
               seq($.type_identifier, optional($.type_arguments)),
               seq(alias('cue', $.identifier), $.member),
            ),
            repeat($.member),
            optional(
               choice(
                  seq($.arguments, repeat($.check)),
                  seq(alias($._check_below, $.check), repeat($.check)),
               ),
            ),
         ),
      ),

   // .latin_name
   // ::when_using
   // The `::` of `Failed::{ reason }` is one too, without a name.
   member: $ =>
      prec.right(
         seq(
            choice('.', '::'),
            optional(
               alias(
                  choice(
                     $.identifier,
                     $.type_identifier,
                     ...KEYWORDS_AS_NAMES,
                  ),
                  $.member_name,
               ),
            ),
         ),
      ),
}

//
//
//

/**
 * What comes after `const` and `editable`: a name and a value, with a type
 * to check it with either before the `=` or after the value. All of it can
 * still be missing.
 *
 * @param {GrammarSymbols<string>} $
 */
function binding($) {
   return optional(
      seq(
         field('name', choice($.identifier, $.type_identifier)),
         optional($.satisfies),
         optional(seq('=', repeat(choice($._value, $.satisfies)))),
      ),
   )
}
