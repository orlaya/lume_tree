//! Everything that can start a line of its own, apart from imports. Most
//! of what's in a declaration is optional, so one that's still being typed
//! keeps its colours and doesn't break the ones below it.
//!
//! The keywords of real declarations come from `scanner.c`, so a new one
//! starts over there. The `future_` ones are ordinary keywords.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

import { startsWith } from './helpers.js'
import { FUTURE_KEYWORDS, KEYWORDS_AS_NAMES } from './keywords.js'

/** @type {Record<string, RuleBuilder<string>>} */
export const declarations = {
   // export = package-wide visibility, publish = external/public API.
   visibility: $ =>
      choice(
         alias($._line_export, 'export'),
         alias($._line_publish, 'publish'),
      ),

   //
   //
   //

   // Stubs for keywords that don't have full grammar yet, just so Zed
   // highlights them while we prototype. Replace with real rules when the
   // language grows.
   // The `prec.right` is only for `cue::`, which is a `reference` instead.
   future_keyword: $ => prec.right(choice(...FUTURE_KEYWORDS)),

   // for each item in items
   // `each` and `in` are only keywords here, they're too common as words.
   future_for_each: $ =>
      prec.right(
         seq(
            'for',
            optional(
               seq('each', optional(seq($.identifier, optional('in')))),
            ),
         ),
      ),

   //
   //
   //

   // enum ErrTypes { ... }
   // need enum Can { ... } satisfies UnitEnum
   // Optional leading export/publish = visibility. `satisfies` can go
   // before the body or after it.
   enum_declaration: $ =>
      prec.right(
         seq(
            choice(
               startsWith($, 'enum', $._line_enum, $._next_enum),
               seq(
                  startsWith($, 'need', $._line_need, $._next_need),
                  alias($._next_enum, 'enum'),
               ),
            ),
            optional(
               seq(
                  field('name', $.type_identifier),
                  optional($.type_parameters),
               ),
            ),
            optional($.satisfies),
            optional($.enum_body),
            optional($.satisfies),
         ),
      ),

   // ...BasisCan brings in another enum's variants as its own.
   // `__` is where a `need enum` can have more added.
   enum_body: $ =>
      prec.right(
         seq(
            '{',
            repeat(
               choice(
                  $.variant,
                  $.spread_type,
                  $.wildcard,
                  $._attribute_like,
                  ',',
                  /\r?\n/,
               ),
            ),
            optional('}'),
         ),
      ),

   // | NotFound
   // | Invalid { reason: String }
   // | Ok { value: String }
   // | 'ES2015.Core'
   // | ...Edit
   // At the start of a line the `|` comes from `scanner.c`, so it's never
   // mistaken for more of a type that isn't closed yet.
   variant: $ =>
      prec.right(
         seq(
            choice('|', alias($._line_variant, '|')),
            optional(
               field(
                  'name',
                  choice($.type_identifier, $.string, $.spread_type),
               ),
            ),
            optional($.variant_params),
            repeat($._attribute_like),
            optional(','),
         ),
      ),

   // Named fields, or a nested enum written inline, `| Range { | Integer }`.
   // It's only a nested enum when a `|` comes first, so a `|` after a half
   // typed field is still the next variant, not one nested inside it. A
   // field always has a name, and a spread only starts a line of the enum.
   // A `__` can go in either, `{ __ }` or `{ reason: String, __ }`.
   variant_params: $ =>
      prec.right(
         seq(
            '{',
            repeat(/\r?\n/),
            optional(
               choice(
                  seq(
                     $.variant,
                     repeat(
                        choice(
                           $.variant,
                           $.spread_type,
                           $.wildcard,
                           ',',
                           /\r?\n/,
                        ),
                     ),
                  ),
                  seq(
                     choice($.named_field, $.wildcard, ','),
                     repeat(choice($.named_field, $.wildcard, ',', /\r?\n/)),
                  ),
               ),
            ),
            optional('}'),
         ),
      ),

   named_field: $ =>
      prec.right(
         seq(
            field('name', $._field_name),
            ':',
            optional(field('type', $._type_or_generic)),
            repeat($.check),
            repeat($.type_alternative),
         ),
      ),

   //
   //
   //

   // struct Result { ... }
   // Optional leading export/publish = visibility.
   struct_declaration: $ =>
      prec.right(
         seq(
            startsWith($, 'struct', $._line_struct, $._next_struct),
            optional(
               seq(
                  field('name', $.type_identifier),
                  optional($.type_parameters),
               ),
            ),
            optional($.satisfies),
            optional($.struct_body),
            optional($.satisfies),
         ),
      ),

   struct_body: $ =>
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

   // A field can be called anything, keywords and capitals included.
   _field_name: $ =>
      choice(
         $.identifier,
         alias(
            choice($.type_identifier, ...KEYWORDS_AS_NAMES),
            $.identifier,
         ),
      ),

   struct_field: $ =>
      prec.right(
         seq(
            field('name', $._field_name),
            ':',
            optional(field('type', $._type_or_generic)),
            repeat($.check),
            repeat($.type_alternative),
            repeat($._attribute_like),
            // Checks go before the comma, but ones after it still highlight.
            optional(seq(',', repeat(alias($._check_below, $.check)))),
         ),
      ),

   //
   //
   //

   // type Binary = Pairs<BinaryName, FilePath>
   // Only a shortcut for a type that already exists. A new shape is always
   // a `struct`, and `maybe`/`required` belong to the field using it. They
   // still highlight, the parser is the one that reports them.
   // Optional leading export/publish = visibility.
   type_declaration: $ =>
      prec.right(
         seq(
            startsWith($, 'type', $._line_type, $._next_type),
            optional(
               seq(
                  field('name', $.type_identifier),
                  optional($.parameters),
                  optional(
                     seq(
                        '=',
                        optional(
                           choice(
                              $.type_match,
                              seq(
                                 field('type', $._type),
                                 repeat($.check),
                              ),
                           ),
                        ),
                     ),
                  ),
               ),
            ),
         ),
      ),

   // type StatusOf(column: Column) = match column contains { ... }
   // The `contains` is only a name to the grammar, the same as everywhere
   // else, so any word there still parses and only `contains` is coloured.
   type_match: $ =>
      prec.right(
         seq(
            'match',
            optional(seq($.reference, optional($.identifier))),
            optional($.object),
         ),
      ),
}
