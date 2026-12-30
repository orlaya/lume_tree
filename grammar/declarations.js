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
   // need enum Can { ... } satisfies SimpleEnum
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
   // A `.` on its own is a mistake, but it's still coloured as one.
   enum_body: $ =>
      prec.right(
         seq(
            '{',
            repeat(
               choice(
                  $.variant,
                  $.spread_type,
                  $.wildcard,
                  $.attribute,
                  '.',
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
   // | ...Edit
   // A string isn't allowed as a name, `| 'ES2015.Core'`, only the parser
   // reports that. It's in here so it doesn't break the variants below it.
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
            repeat($.attribute),
            optional(','),
         ),
      ),

   // Named fields, or a nested enum written inline, `| Range { | Integer }`.
   // Whatever comes first decides: a `|` or a spread is a nested enum. An
   // annotation first goes the nested way too, as that takes fields as
   // well, while the parser looks past it to decide. A `|` after a half
   // typed field is still the next variant, not one nested inside it.
   // Fields and variants mixed is a mistake, but either is still read in
   // the other so its `}` isn't the enum's.
   // A `__` can go in either, `{ __ }` or `{ reason: String, __ }`.
   variant_params: $ =>
      prec.right(
         seq(
            '{',
            repeat(/\r?\n/),
            optional(
               choice(
                  seq(
                     choice($.variant, $.spread_type, $.attribute),
                     repeat(
                        choice(
                           $.variant,
                           $.spread_type,
                           $.wildcard,
                           $.attribute,
                           $.named_field,
                           ',',
                           /\r?\n/,
                        ),
                     ),
                  ),
                  seq(
                     choice($.named_field, $.wildcard, ','),
                     repeat(
                        choice(
                           $.named_field,
                           $.wildcard,
                           $.spread_type,
                           $.attribute,
                           ',',
                           /\r?\n/,
                        ),
                     ),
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
                  $.attribute,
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
            repeat($.attribute),
            optional(','),
         ),
      ),

   //
   //
   //

   // type Binary = Pairs<BinaryName, FilePath>
   // Only a shortcut for a type that already exists. A new shape is always
   // a `struct`, and `maybe`/`required` belong to the field using it. They
   // still highlight, the parser is the one that reports them.
   // type DbClient, type Array<item>
   // A vague type, with nothing after its name. Only it takes generics, but
   // an alias with them still highlights, the parser is the one that
   // reports it.
   // Optional leading export/publish = visibility.
   type_declaration: $ =>
      prec.right(
         seq(
            startsWith($, 'type', $._line_type, $._next_type),
            optional(
               seq(
                  field('name', $.type_identifier),
                  optional($.type_parameters),
                  optional($.parameters),
                  optional(
                     seq(
                        '=',
                        optional(
                           choice(
                              $.type_match,
                              seq(
                                 field('type', $._type_or_generic),
                                 repeat($.check),
                                 repeat($.type_alternative),
                              ),
                              // type Leading =
                              //    | String
                              repeat1($.type_alternative),
                           ),
                        ),
                     ),
                  ),
               ),
            ),
         ),
      ),

   // type StatusOf(column: Column) = match column includes { ... }
   // The `includes` is only a name to the grammar, the same as everywhere
   // else, so any word there still parses and only `includes` is coloured.
   type_match: $ =>
      prec.right(
         seq(
            'match',
            optional(seq($.reference, optional($.identifier))),
            optional($.object),
         ),
      ),
}
