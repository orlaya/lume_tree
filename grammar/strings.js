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
   // One in ordinary quotes ends with its line, closed or not. `scanner.c`
   // ends one that isn't closed, rather than its quote being optional, as an
   // optional end costs states in every place a string can go. Backticks can
   // run over several lines, so the scanner ends those that are never closed
   // right before the next declaration.
   string: $ =>
      choice(
         seq("'", ...contents($, [text(/[^'\\\n]+/)]), quoteEnd($, /\\?'/)),
         seq('"', ...contents($, [text(/[^"\\\n]+/)]), quoteEnd($, /\\?"/)),
         seq(
            '`',
            ...contents($, [
               // Never past the end of a line in one go, as the scanner
               // has to see every newline first.
               text(/[^`$\\\n]+|[$\n]/),
               $.interpolation,
            ]),
            choice(text(/\\?`/), $._unclosed_template),
         ),
      ),

   // Any other backslash is only text, so it never escapes a quote or a `${`.
   string_escape: $ => text(/\\([ntr]|\{[0-9a-fA-F]+\})/),

   // `\\` is two backslash tokens rather than one escape, so only the first
   // is coloured as the escape and the second looks like the text it is.
   escaped_backslash: $ => prec(1, seq(alias($._backslash, $.escape_marker), $._backslash)),

   _backslash: $ => text('\\'),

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

/**
 * The closing quote, or the end of the line when there isn't one. Either
 * takes a `\` right before it, as that has nothing to escape.
 *
 * @param {GrammarSymbols<string>} $
 * @param {RegExp} quote
 */
function quoteEnd($, quote) {
   return choice(text(quote), $._string_line_end)
}

/**
 * What's between a string's quotes, where `pieces` are everything that
 * isn't a backslash. A backslash on its own is only text, but it's never
 * followed by another, as that pair is always `\\`. Without that, the
 * `\\n` in `'\\n'` would be read as `\` and then `\n`. One right before
 * the end is part of the end, as an optional `\` here costs ~280 states.
 *
 * @param {GrammarSymbols<string>} $
 * @param {RuleOrLiteral[]} pieces
 */
function contents($, pieces) {
   return [
      repeat(
         choice(
            ...pieces,
            $.string_escape,
            $.escaped_backslash,
            seq($._backslash, choice(...pieces)),
         ),
      ),
   ]
}
