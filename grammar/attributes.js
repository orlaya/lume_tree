//! Attributes are far looser in here than in the Rust parser, which is the
//! one that reports mistakes. That makes it hard to tell where one that
//! isn't closed ends, and most of these rules are about not swallowing the
//! field or variant below it.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

/** @type {Record<string, RuleBuilder<string>>} */
export const attributes = {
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
