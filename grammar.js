//! The order in here matters. `source_file` has to be the first rule, and
//! when two tokens match the same text, the one defined first wins. So the
//! groups in `rules` are spread in the order their tokens need, with the
//! plain ones from `tokens.js` last. Run `lm:check` after moving any.

/// <reference types="./_config/tree-sitter-types.d.ts" />
// @ts-check

import { attributes } from './grammar/attributes.js'
import { chains } from './grammar/chains.js'
import { checks } from './grammar/checks.js'
import { cues } from './grammar/cues.js'
import { declarations } from './grammar/declarations.js'
import { functions } from './grammar/functions.js'
import { imports } from './grammar/imports.js'
import { strings } from './grammar/strings.js'
import { testing } from './grammar/testing.js'
import { tokens } from './grammar/tokens.js'
import { types } from './grammar/types.js'
import { values } from './grammar/values.js'

export default grammar({
   name: 'lume',

   extras: $ => [/[ \t]/, $.comment],

   // The keywords that start a declaration come from `scanner.c`, so they're
   // only keywords at the start of a line (`_line_`) or straight after
   // `export`/`publish` (`_next_`). Same order as the enum in there.
   externals: $ => [
      $._line_import,
      $._line_publish,
      $._line_export,
      $._line_enum,
      $._line_struct,
      $._line_type,
      $._line_const,
      $._line_function,
      $._line_editable,
      $._line_chain,
      $._line_unit,
      $._line_snap,
      $._line_cue,
      $._line_need,
      $._line_annotation,
      $._next_enum,
      $._next_struct,
      $._next_type,
      $._next_const,
      $._next_function,
      $._next_editable,
      $._next_chain,
      $._next_cue,
      $._next_need,
      $._next_annotation,
      // A newline with a chained check somewhere below it.
      $._chain_newline,
      // The same, with a `|` or `+` that carries on the type above it. One
      // token for both would save over a thousand states, but it can't be
      // done. In an enum, after the type in `| Integer`, only the newline
      // can tell a check below it from the next `|`.
      $._alternative_newline,
      // These take up no space, and end a string that isn't closed. One in
      // backticks right before the next declaration, one in quotes at the
      // end of its line.
      $._unclosed_template,
      $._string_line_end,
      // The `|` of a variant, at the start of a line in an enum.
      $._line_variant,
      // A newline after a `|` or `+`, with the type it's joining below it.
      $._type_below,
      // The `valid` of an annotation's `valid on`. As a keyword in the
      // grammar, tree-sitter would let it cut off `function f(valid: ...)`.
      $._valid,
      // Never matches anything, it only tells the scanner where it is.
      $._in_import_list,
      $._error_sentinel,
   ],

   // Makes keywords only match whole words, so `in` never matches `inside`.
   // Tree-sitter silently drops this for any keyword that another token could
   // also match, so `path_segment` and `attribute_arg` must never match a
   // plain word, they leave those to `identifier`.
   word: $ => $.identifier,

   conflicts: $ => [
      // `publish` starts both `publish ./some/path` and `publish struct`, only
      // what follows it can tell.
      [$.publish_statement, $.visibility],
      // The dot after a type is either a variant, `DbError.QueryFailed`, or a
      // check, `String.max(20)`. Only the capital after it can tell.
      [$._named_type, $.variant_type],
      [$.variant_type],
      // A newline after an annotation's head is only its own when a `valid`
      // comes after it, see `annotation_declaration`.
      [$.annotation_declaration],
   ],

   rules: {
      source_file: $ => repeat(choice($._definition, /\r?\n/)),

      _definition: $ =>
         choice(
            $.import_statement,
            $.publish_statement,
            $.enum_declaration,
            $.struct_declaration,
            $.type_declaration,
            $.const_declaration,
            $.function_declaration,
            $.editable_declaration,
            $.chain_declaration,
            $.cue_declaration,
            $.need_declaration,
            $.unit_declaration,
            $.snap_declaration,
            $.annotation_declaration,
            $.visibility,
            $.attribute,
            // So a sketch doesn't need a declaration around it. It's also how
            // a function gets its body, see `functions.js`.
            $._value,
            $.future_for_each,
            $.future_arrow,
            // What's left of a body that ended early, because something in it
            // didn't belong there. Not `)`, it's how an attribute over several
            // lines is told apart from one that isn't closed.
            $.key,
            ',',
            ']',
            '}',
         ),

      ...imports,
      ...declarations,
      ...functions,
      ...cues,
      ...chains,
      ...testing,
      ...values,
      ...checks,
      ...types,
      ...attributes,
      ...strings,
      ...tokens,
   },
})
