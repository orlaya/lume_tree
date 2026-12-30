//! What can be written where a type goes. `_type` is for nearly
//! everywhere, `_named_type` leaves out a nested struct for after an arrow,
//! where a `{` is the start of the function's body.
//!
//! Which names are built in is up to `highlights.scm`, not the grammar.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

import { KEYWORDS_AS_GENERICS } from './keywords.js'

/** @type {Record<string, RuleBuilder<string>>} */
export const types = {
   _type: $ =>
      choice($.maybe_type, $.required_type, $.nested_struct, $._named_type),

   // Anywhere a type goes, so `basis::Can` too, which starts lowercase.
   _type_or_generic: $ => choice($._type, $.lowercase_type),

   _named_type: $ =>
      choice(
         $.generic_type,
         $.function_type,
         $.variant_type,
         $.type_identifier,
      ),

   // DbError.QueryFailed
   // A lowercase name after the dot is a check instead, `String.max(20)`.
   // Like a check, a variant can go on the line below, as a line that starts
   // with a dot can only carry on the one above.
   variant_type: $ =>
      seq(
         $.type_identifier,
         repeat1(
            seq(
               repeat($._chain_newline),
               '.',
               alias($.type_identifier, $.member_name),
            ),
         ),
      ),

   // The `| String` in `Integer | String`, or the `+ Database` in a cue's
   // needs. They go anywhere a type does. The first type isn't part of it.
   // The type can be on the line below, unless that's the next field.
   type_alternative: $ =>
      prec.right(
         seq(
            repeat($._alternative_newline),
            choice('|', '+'),
            repeat($._type_below),
            optional($._type_or_generic),
            repeat($.check),
         ),
      ),

   // Fn(Integer, String) -> Boolean
   // StatusOf(column)
   // Any name is accepted before the `(`. `Fn` can't be a keyword here, as
   // it would also match `type_identifier`, see `word`. Above the others, so
   // the `(` is never left for something else.
   function_type: $ =>
      prec.right(
         1,
         seq(
            field('name', $.type_identifier),
            $.function_type_arguments,
            optional($.future_arrow),
         ),
      ),

   function_type_arguments: $ =>
      prec.right(
         seq(
            '(',
            repeat($._type_item),
            optional(')'),
         ),
      ),

   // The `a` in `value: a`, or a mistake like `apply: function(Integer)`.
   // With a `::` it's the package a type is from, `gist::Cue`.
   lowercase_type: $ =>
      prec.right(
         seq(
            $._generic_name,
            optional(
               choice(
                  seq($.function_type_arguments, optional($.future_arrow)),
                  seq('::', optional($._named_type)),
               ),
            ),
         ),
      ),

   // Any keyword is a generic's name too, `value: match`, apart from
   // `maybe` and `required`. One that starts a declaration is already an
   // `identifier` partway along a line, and at the start of one it's
   // still the next declaration, see `scanner.c`. Where the keyword means
   // something, it's that, `type Of = match ...`.
   _generic_name: $ =>
      choice(
         $.identifier,
         prec(-1, alias(choice(...KEYWORDS_AS_GENERICS), $.identifier)),
      ),

   // --> String       what a function returns, or a `match` arm
   // -> String        the return inside an `Fn(...)` type
   // Either is accepted anywhere, using the wrong one isn't up to the
   // highlighting.
   future_arrow: $ =>
      prec.right(
         seq(
            choice('-->', '->'),
            optional(
               seq(
                  choice($._named_type, $.maybe_type, $.lowercase_type),
                  repeat($.check),
                  repeat($.type_alternative),
               ),
            ),
         ),
      ),

   maybe_type: $ => prec.right(seq('maybe', optional($._type_or_generic))),

   required_type: $ =>
      prec.right(seq('required', optional($._type_or_generic))),

   // Above the others, so a `<` is never read as "less than".
   generic_type: $ =>
      prec.right(
         1,
         seq(field('name', $.type_identifier), $.type_arguments),
      ),

   // The closing `>` is optional, so an `Array<` that's still being typed
   // doesn't break everything below it.
   type_arguments: $ =>
      prec.right(
         seq(
            '<',
            repeat($._type_item),
            optional('>'),
         ),
      ),

   // A lowercase name is always a generic in here. A `name:` can't be in a
   // list of types, so it's the next field below a `<` or `(` that isn't
   // closed. It's read in the list so the field still looks like one.
   _type_item: $ =>
      choice($._type_or_generic, $.type_alternative, $.key, ',', /\r?\n/),

   nested_struct: $ =>
      prec.right(
         seq(
            '{',
            repeat(
               choice(
                  $.struct_field,
                  $.spread_type,
                  $.attribute,
                  ',',
                  /\r?\n/,
               ),
            ),
            optional('}'),
         ),
      ),

   // satisfies SimpleEnum
   // satisfies Enum + Something
   // Never a nested struct, as a `{` after it is the start of a body.
   satisfies: $ =>
      prec.right(
         seq(
            'satisfies',
            optional(
               seq(
                  field('type', $._named_type),
                  repeat($.check),
                  repeat($.type_alternative),
               ),
            ),
         ),
      ),

   // `__` in a `need enum`, where more can be added. Above `identifier`,
   // which it would match too.
   wildcard: $ => token(prec(1, /__+/)),

   // ...ErrTypes
   // ...basis::ErrTypes, where `basis` is only where it's from
   // ...Result<String, DbError>, the only place types are filled in short
   spread_type: $ =>
      prec.right(
         seq(
            '...',
            optional(
               choice(
                  $._spread_name,
                  seq(
                     alias($.identifier, $.module_name),
                     '::',
                     optional($._spread_name),
                  ),
               ),
            ),
         ),
      ),

   _spread_name: $ =>
      prec.right(seq($.type_identifier, optional($.type_arguments))),
}
