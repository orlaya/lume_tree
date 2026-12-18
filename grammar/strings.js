//! Strings are in pieces, so the escapes and the code in a `${}` can have
//! colours of their own. Every piece has to go through `text`, or the
//! spaces and the `//` in a string are treated like the ones in code.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check
// oxlint-disable style/quotes -- it turns `"'"` into `'\''`

/** @type {Record<string, RuleBuilder<string>>} */
export const strings = {
   // 'plain text'
   // "it's plain too"
   // `hello ${name}`
   // One in ordinary quotes ends with its line, closed or not. Backticks can
   // run over several, so `scanner.c` ends those that are never closed, right
   // before the next declaration.
   string: $ =>
      choice(
         seq(
            "'",
            repeat(choice(text(/[^'\\\n]+|\\/), $.string_escape)),
            optional(text("'")),
         ),
         seq(
            '"',
            repeat(choice(text(/[^"\\\n]+|\\/), $.string_escape)),
            optional(text('"')),
         ),
         seq(
            '`',
            repeat(
               choice(
                  // Never past the end of a line in one go, as the scanner
                  // has to see every newline first.
                  text(/[^`$\\\n]+|[$\\\n]/),
                  $.string_escape,
                  $.interpolation,
               ),
            ),
            choice(text('`'), $._unclosed_template),
         ),
      ),

   // Any other backslash is only text, so it never escapes a quote or a `${`.
   string_escape: $ => text(/\\([ntr\\]|u\{[0-9a-fA-F]+\})/),

   // The `}` can't be optional, or the code in here could also be read as
   // the rest of the string.
   interpolation: $ =>
      seq(
         text('${'),
         repeat($._body_item),
         choice('}', $._unclosed_template),
      ),
}

//
//
//

/**
 * A piece of a string. Spaces in front are part of it instead of being
 * skipped, and it comes before everything else, so the `//` in
 * `'https://...'` is never a comment.
 *
 * @param {string | RegExp} piece
 */
function text(piece) {
   return token.immediate(prec(1, piece))
}
