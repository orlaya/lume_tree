//! What can be written where a type goes. `_type` is for nearly
//! everywhere, `_named_type` leaves out a nested struct for after an arrow,
//! where a `{` is the start of the function's body.
//!
//! Which names are built in is up to `highlights.scm`, not the grammar.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

/** @type {Record<string, RuleBuilder<string>>} */
export const types = {
   _type: $ =>
      choice($.maybe_type, $.required_type, $.nested_struct, $._named_type),

   // Everywhere but after a `type`'s `=`, which only takes `_type`.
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
   variant_type: $ =>
      seq(
         $.type_identifier,
         repeat1(seq('.', alias($.type_identifier, $.member_name))),
      ),

   // The `| String` in `Integer | String`, or the `+ Database` in a cue's
   // needs. Only a signature is meant to have them, but they highlight
   // anywhere. The first type isn't part of it.
   type_alternative: $ =>
      prec.right(
         seq(
            repeat($._alternative_newline),
            choice('|', '+'),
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
            optional(choice(')', $._unclosed_types)),
         ),
      ),

   // The `a` in `value: a`, or a mistake like `apply: function(Integer)`.
   // With a `::` it's the package a type is from, `gist::Cue`.
   lowercase_type: $ =>
      prec.right(
         seq(
            $.identifier,
            optional(
               choice(
                  seq($.function_type_arguments, optional($.future_arrow)),
                  seq('::', optional($._named_type)),
               ),
            ),
         ),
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
            optional(choice('>', $._unclosed_types)),
         ),
      ),

   // A lowercase name is always a generic in here. When it's really the next
   // field, below a `<` or `(` that isn't closed, `scanner.c` has already
   // ended the list with `_unclosed_types`.
   _type_item: $ =>
      choice($._type_or_generic, $.type_alternative, ',', /\r?\n/),

   nested_struct: $ =>
      prec.right(
         seq(
            '{',
            repeat(
               choice(
                  $.struct_field,
                  $.spread_type,
                  $._attribute_like,
                  ',',
                  /\r?\n/,
               ),
            ),
            optional('}'),
         ),
      ),

   // satisfies UnitEnum
   // satisfies AnyEnum + Something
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
   spread_type: $ => prec.right(seq('...', optional($.type_identifier))),
}
