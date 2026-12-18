//! Attributes are far looser in here than in the Rust parser, which is the
//! one that reports mistakes. That makes it hard to tell where one that
//! isn't closed ends, and most of these rules are about not swallowing the
//! field or variant below it.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

/** @type {Record<string, RuleBuilder<string>>} */
export const attributes = {
   _attribute_like: $ => choice($.attribute, $.builtin_attribute),

   // #aka('workspace:*')
   // #default(1440)
   // #derive(this-thing, that_thing, 'or this string')
   // The parser insists on the `#` and the parentheses, but `aka 'this'`
   // still highlights.
   attribute: $ =>
      prec.right(seq('#', $.attribute_name, optional($.attribute_arguments))),

   builtin_attribute: $ =>
      prec.right(
         seq($.builtin_attribute_name, optional($.attribute_arguments)),
      ),

   attribute_arguments: $ =>
      choice(
         seq(
            '(',
            repeat(choice($._attribute_alternatives, ',', /\r?\n/)),
            ')',
         ),
         // Still being typed. It ends with its line, otherwise the names
         // of the fields below it would count as more arguments.
         seq('(', repeat(choice($._attribute_alternatives, ','))),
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
            $.attribute_value,
            repeat(seq('|', optional($.attribute_value))),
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

   builtin_attribute_name: $ => choice('aka', 'default'),

   attribute_name: $ =>
      /[a-zA-Z_][a-zA-Z0-9_-]*(?::[a-zA-Z_][a-zA-Z0-9_-]*)*/,
   attribute_list_delimiter: $ => token(/,[ \t]+/),

   // Unquoted attribute argument with a dash in it, `flat-aliases`. Ones
   // without a dash are an `identifier`, aliased in `attribute_value`.
   attribute_arg: $ => /[a-z_][a-zA-Z0-9_]*-[\w\-]*/,
}
