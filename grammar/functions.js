//! Functions, and the parameters that cues, chains and types share with them.
//!
//! What a function returns and its body aren't part of the declaration. The
//! `-->` is often on the line below, so they're left to be picked up as a
//! `future_arrow` and an `object` wherever they are.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

import { startsWith } from './helpers.js'

/** @type {Record<string, RuleBuilder<string>>} */
export const functions = {
   // function identity<a>(value: a)
   function_declaration: $ =>
      prec.right(
         seq(
            startsWith($, 'function', $._line_function, $._next_function),
            optional(
               seq(
                  field('name', $.identifier),
                  optional($.type_parameters),
                  optional($.parameters),
               ),
            ),
         ),
      ),

   // <ok, err>, which can go over several lines like any other list.
   // <enum, match> as well, see `_generic_name`. A `maybe` or `required` is
   // never one, but it's in here so it doesn't break what's after it.
   type_parameters: $ =>
      prec.right(
         seq(
            '<',
            repeat(
               choice(
                  $._generic_name,
                  $.type_identifier,
                  'maybe',
                  'required',
                  ',',
                  /\r?\n/,
               ),
            ),
            optional('>'),
         ),
      ),

   // (name: String, columns: Array<Column>)
   // A value is accepted too, as in `--> IndexCondition(column)`. Only what's
   // after the name shows which one it is.
   parameters: $ =>
      prec.right(
         seq(
            '(',
            repeat(
               choice(
                  $.parameter,
                  $.destructured_parameter,
                  $.reference,
                  $.spread,
                  $.list,
                  $.string,
                  $.number,
                  ',',
                  /\r?\n/,
               ),
            ),
            optional(')'),
         ),
      ),

   // ({ cost: Decimal, qty: maybe Integer })
   destructured_parameter: $ =>
      prec.right(
         seq(
            '{',
            repeat(
               choice($.parameter, $.reference, $.spread, ',', /\r?\n/),
            ),
            optional('}'),
         ),
      ),

   parameter: $ =>
      prec.right(
         seq(
            field('name', $._field_name),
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
}
