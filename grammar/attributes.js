//! Attributes are far looser in here than in the Rust parser, which is the
//! one that reports mistakes. That makes it hard to tell where one that
//! isn't closed ends, and most of these rules are about not swallowing the
//! field or variant below it. Declaring one, `annotation #aka(...)`, is
//! in here too.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

import { startsWith } from './helpers.js'

/** @type {Record<string, RuleBuilder<string>>} */
export const attributes = {
   // publish annotation #aka(names: Union<String>)
   //    valid on Struct | StructField | EnumVariant
   // Not `prec.right`, so a newline after the head is tried both ways, and
   // only kept when a `valid` comes after it. A newline token of its own
   // would copy everything an unclosed `(` or `<` holds.
   annotation_declaration: $ =>
      seq($._annotation_head, optional($._valid_on_below)),

   _annotation_head: $ =>
      prec.right(
         seq(
            startsWith($, 'annotation', $._line_annotation, $._next_annotation),
            optional(
               choice(
                  seq(
                     '#',
                     optional(
                        seq(field('name', $.attribute_name), optional($._annotation_takes)),
                     ),
                  ),
                  // Without its name, `annotation valid on Struct`.
                  $.valid_on,
               ),
            ),
         ),
      ),

   // `valid on` on the same line only goes where nothing can still be
   // open: after the name, a plain type, or the `)`. Anywhere an unclosed
   // `(` or `<` could end cost over 900 states, so after `Union<String>`
   // it has to go on the next line.
   _annotation_takes: $ =>
      prec.right(
         choice(
            alias($._annotation_parameters, $.parameters),
            seq(
               ':',
               optional(
                  choice(
                     field('type', $._type_or_generic),
                     seq(field('type', $.type_identifier), $.valid_on),
                  ),
               ),
            ),
            $.valid_on,
         ),
      ),

   // (names: Union<String>)
   // A `valid` at the start of a line in one that isn't closed is still
   // `valid on`. Only straight after the newline, as after a parameter it
   // costs the same as after an unclosed `<`.
   _annotation_parameters: $ =>
      prec.right(
         seq(
            '(',
            repeat(
               choice(
                  $.parameter,
                  ',',
                  prec.right(seq(/\r?\n/, optional($.valid_on))),
               ),
            ),
            optional(seq(')', optional($.valid_on))),
         ),
      ),

   // Several newlines, so a comment can go in between. Wins over the same
   // lines read as loose values at the top level.
   _valid_on_below: $ => prec.dynamic(1, seq(repeat1(/\r?\n/), $.valid_on)),

   // valid on Struct | StructField
   // `valid` comes from `scanner.c`, see `externals`. Both are only
   // keywords in here, anywhere else they're names.
   valid_on: $ =>
      prec.right(
         seq(
            alias($._valid, 'valid'),
            optional(
               seq(
                  'on',
                  optional(
                     seq(field('type', $._named_type), repeat($.type_alternative)),
                  ),
               ),
            ),
         ),
      ),

   // #aka('workspace:*')
   // #default(1440)
   // #derive(this-thing, that_thing, 'or this string')
   // The parser insists on the parentheses, but `#aka 'this'` still
   // highlights.
   attribute: $ =>
      prec.right(seq('#', $.attribute_name, optional($.attribute_arguments))),

   attribute_arguments: $ =>
      choice(
         // The `)` is optional, and one that's never closed takes in the
         // fields below it. A `name:` is allowed in here so they still look
         // like fields, as it can't be an argument.
         prec.right(
            seq(
               '(',
               repeat(choice($._attribute_alternatives, $.key, ',', /\r?\n/)),
               optional(')'),
            ),
         ),
         prec.right(
            seq(
               $.attribute_value,
               repeat1(seq($.attribute_list_delimiter, $.attribute_value)),
            ),
         ),
         $.inline_attribute_arguments,
      ),

   inline_attribute_arguments: $ =>
      prec.right(
         choice(
            $.attribute_value,
            seq($.attribute_value, repeat1(seq('|', $.attribute_value))),
         ),
      ),

   // 'CATALOGUES' | 'CATALOGS'
   // The `|` has to be on the same line as what's before it. At the start
   // of a line it's the next variant, the Rust parser does the same.
   _attribute_alternatives: $ =>
      prec.right(
         seq(
            $._attribute_argument,
            repeat(seq('|', optional($._attribute_argument))),
         ),
      ),

   attribute_value: $ =>
      choice(
         $.string,
         $.number,
         $.type_identifier,
         alias($.identifier, $.attribute_arg),
         $.attribute_arg,
      ),

   // #default(Status.Draft)
   // Only between parentheses, as without them it costs ~200 more states.
   _attribute_argument: $ =>
      choice(
         $.attribute_value,
         alias($._attribute_variant, $.variant_type),
         alias($._attribute_module_type, $.lowercase_type),
      ),

   // The same as a `variant_type`, only never over several lines, as a
   // `_chain_newline` would be valid in too many places. Above a plain name,
   // so the dot is never left for something else.
   _attribute_variant: $ =>
      prec.right(
         1,
         seq(
            $.type_identifier,
            repeat1(seq('.', alias($.type_identifier, $.member_name))),
         ),
      ),

   // #default(basis::Can.Create)
   // Above a plain word, so the `::` is never left for something else.
   _attribute_module_type: $ =>
      prec.right(
         1,
         seq(
            $.identifier,
            '::',
            optional(
               choice(
                  $.type_identifier,
                  alias($._attribute_variant, $.variant_type),
               ),
            ),
         ),
      ),

   attribute_name: $ =>
      /[a-zA-Z_][a-zA-Z0-9_-]*(?::[a-zA-Z_][a-zA-Z0-9_-]*)*/,
   attribute_list_delimiter: $ => token(/,[ \t]+/),

   // Unquoted attribute argument with a dash in it, `flat-aliases`. Ones
   // without a dash are an `identifier`, aliased in `attribute_value`.
   attribute_arg: $ => /[a-z_][a-zA-Z0-9_]*-[\w\-]*/,
}
