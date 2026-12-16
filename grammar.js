/// <reference types="./_config/tree-sitter-types.d.ts" />
// @ts-check

// Highlight-only stubs, see `future_keyword`.
const FUTURE_KEYWORDS = [
   'if',
   'otherwise',
   'return',
   'match',
   'when',
   'else',
   'component',
   'repeat',
   'while',
   'until',
]

// Every keyword that can also be used as an ordinary name, where a name is
// clearly what's meant. Any new keyword needs to end up in here too, unless
// it's one of the `externals`, as those are already names everywhere else.
const KEYWORDS_AS_NAMES = [
   ...FUTURE_KEYWORDS,
   'for',
   'maybe',
   'required',
   'aka',
   'default',
]

//
//
//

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
      $._next_enum,
      $._next_struct,
      $._next_type,
      $._next_const,
      $._next_function,
      $._next_editable,
      // A newline with a chained check somewhere below it.
      $._chain_newline,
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
      // A keyword inside an unclosed struct is either a field name or the
      // start of the next declaration, only what follows it can tell.
      [$.struct_body],
      // A name on the line below an unclosed `#derive(` is either another
      // argument or the next field, only what follows it can tell.
      [$.attribute_arguments],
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
            $.future_keyword,
            $.future_for_each,
            $.future_arrow,
            $.future_operator,
            $.visibility,
            $._attribute_like,
         ),

      _attribute_like: $ => choice($.attribute, $.builtin_attribute),

      // ────────────────────────────────
      // import orlaya/gist::{ User, Result, MAX_SIZE, do_thing }
      // import orlaya/gist/cue/fibre::{ Queue, queue }
      import_statement: $ =>
         prec.right(seq(alias($._line_import, 'import'), $._import_from)),

      // ────────────────────────────────
      // publish ./types/catalogs::{ PNPM_CATALOGS, PNPM_SETTINGS }
      // Mirrors import_statement — re-export form used in `pub.lm` barrel files.
      publish_statement: $ =>
         prec.right(seq(alias($._line_publish, 'publish'), $._import_from)),

      _import_from: $ =>
         prec.right(
            seq(
               field('path', $.import_path),
               optional(seq('::', optional($._import_names))),
            ),
         ),

      _import_names: $ =>
         prec.right(
            seq(
               '{',
               repeat(choice($._imported_item, ',', /\r?\n/)),
               optional('}'),
            ),
         ),

      _imported_item: $ =>
         choice(
            alias($.identifier, $.imported_name),
            alias(choice(...KEYWORDS_AS_NAMES), $.imported_name),
            $.imported_attribute_namespace,
            $._in_import_list,
         ),

      imported_attribute_namespace: $ =>
         seq('#', field('name', $.attribute_name)),

      // export = package-wide visibility, publish = external/public API.
      visibility: $ =>
         choice(
            alias($._line_export, 'export'),
            alias($._line_publish, 'publish'),
         ),

      // ────────────────────────────────
      // Stubs for keywords that don't have full grammar yet — just the leading
      // keyword (plus optional visibility) so Zed highlights them while we
      // prototype. Replace with real declaration rules when the language grows.
      const_declaration: $ =>
         prec.right(startsWith($, 'const', $._line_const, $._next_const)),
      function_declaration: $ =>
         prec.right(
            startsWith($, 'function', $._line_function, $._next_function),
         ),
      editable_declaration: $ =>
         prec.right(
            startsWith($, 'editable', $._line_editable, $._next_editable),
         ),
      future_keyword: $ => choice(...FUTURE_KEYWORDS),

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

      // --> String       what a function returns, or a `match` arm
      // -> String        the return inside an `Fn(...)` type
      // Either is accepted anywhere, using the wrong one isn't up to the
      // highlighting.
      future_arrow: $ =>
         prec.right(
            seq(
               choice('-->', '->'),
               optional(choice($._named_type, $.maybe_type)),
            ),
         ),

      // There can't be a `>>` in here, it would swallow the end of
      // `Pairs<String, Array<String>>`.
      future_operator: $ => '...',

      // Forms:
      //   lume/some/path            — package
      //   #aliased/some/path        — alias
      //   #/some/path               — not allowed, but still highlights
      //   ./some/path, ../some/path — relative (. or .. max)
      // Everything up to the first slash is the name, `orlaya:gist/cue` is the
      // package `orlaya:gist`.
      // The prefix is just the special char(s); the / and the rest are body.
      // This keeps path slashes visually consistent and lets the parser accept
      // in-progress paths like `import .` or `import #` mid-typing.
      import_path: $ =>
         prec.right(
            seq(
               choice(
                  $.path_relative_prefix,
                  seq(
                     $.path_alias_prefix,
                     optional(pathWord($, $.path_name)),
                  ),
                  pathWord($, $.path_name),
               ),
               optional(':'), // half-typed, `import node:`
               optional($.path_body),
            ),
         ),

      path_alias_prefix: $ => '#',
      path_relative_prefix: $ => /\.\.?/,

      path_body: $ => repeat1($._slash_segment),

      _slash_segment: $ =>
         prec.right(
            seq('/', optional(pathWord($, $.path_segment)), optional(':')),
         ),

      // Segments that aren't a plain word: `@scope`, `some-folder`, `2024`,
      // `node:fs`. A `:` needs something after it, so that the `::` before the
      // names is never part of one.
      path_segment: $ =>
         /([a-zA-Z_][a-zA-Z0-9_]*([\-.@]|:[\w@])|[0-9@])([\w\-.@]|:[\w@])*/,

      // ────────────────────────────────
      // enum ErrTypes { ... }
      // Optional leading export/publish = visibility.
      enum_declaration: $ =>
         seq(
            startsWith($, 'enum', $._line_enum, $._next_enum),
            optional(field('name', $.type_identifier)),
            optional($.enum_body),
         ),

      enum_body: $ =>
         prec.right(
            seq(
               '{',
               repeat(choice($.variant, $._attribute_like, /\r?\n/)),
               optional('}'),
            ),
         ),

      // | NotFound
      // | Invalid { reason: String }
      // | Ok { value: String }
      // | Err { ...ErrTypes }
      // | 'ES2015.Core'
      variant: $ =>
         prec.right(
            seq(
               '|',
               field('name', choice($.type_identifier, $.string)),
               optional($.variant_params),
               repeat($._attribute_like),
               optional(','),
            ),
         ),

      variant_params: $ =>
         seq(
            '{',
            repeat(
               choice($.spread_type, $.named_field, $._type, ',', /\r?\n/),
            ),
            '}',
         ),

      named_field: $ =>
         seq(
            field('name', $._field_name),
            ':',
            field('type', $._type),
            repeat($.check),
         ),

      // ────────────────────────────────
      // struct Result { ... }
      // Optional leading export/publish = visibility.
      struct_declaration: $ =>
         seq(
            startsWith($, 'struct', $._line_struct, $._next_struct),
            optional(field('name', $.type_identifier)),
            optional($.struct_body),
         ),

      // The arrow is only here for mistakes like `function(Integer) -> String`
      // instead of `Fn`. Without it the arrow counts as the end of the struct.
      struct_body: $ =>
         seq(
            '{',
            repeat(
               choice(
                  $.struct_field,
                  $.spread_type,
                  $.future_arrow,
                  $._attribute_like,
                  ',',
                  /\r?\n/,
               ),
            ),
            optional('}'),
         ),

      // A field can be called anything, keywords included.
      _field_name: $ =>
         choice(
            $.identifier,
            alias(choice(...KEYWORDS_AS_NAMES), $.identifier),
         ),

      struct_field: $ =>
         prec.right(
            seq(
               field('name', $._field_name),
               ':',
               field('type', $._type),
               repeat($.check),
               repeat($._attribute_like),
               optional(','),
            ),
         ),

      //
      //
      //

      // type Binary = Pairs<BinaryName, FilePath>
      // Only a shortcut for a type that already exists. A new shape is always
      // a `struct`, and `maybe`/`required` belong to the field using it.
      // Optional leading export/publish = visibility.
      type_declaration: $ =>
         seq(
            startsWith($, 'type', $._line_type, $._next_type),
            optional(
               seq(
                  field('name', $.type_identifier),
                  optional(
                     seq(
                        '=',
                        optional(
                           seq(field('type', $._named_type), repeat($.check)),
                        ),
                     ),
                  ),
               ),
            ),
         ),

      //
      //
      //

      // .min(1, 'Needs something to watch')
      // Chained onto the type of a field or a `type`, on the same line or on
      // the lines below. Any name is accepted, what's a real check isn't up
      // to the highlighting. Everything after the dot can still be missing.
      check: $ =>
         prec.right(
            seq(
               repeat($._chain_newline),
               '.',
               optional(field('name', $._check_name)),
               optional($.check_arguments),
            ),
         ),

      _check_name: $ =>
         choice(
            alias($.identifier, $.check_name),
            alias(choice(...KEYWORDS_AS_NAMES), $.check_name),
         ),

      check_arguments: $ =>
         prec.right(
            seq(
               '(',
               repeat(choice($.string, $.number, ',', /\r?\n/)),
               optional(')'),
            ),
         ),

      // ────────────────────────────────
      // Types

      _type: $ =>
         choice(
            $.maybe_type,
            $.required_type,
            $.nested_struct,
            $._named_type,
         ),

      _named_type: $ =>
         choice($.generic_type, $.function_type, $.type_identifier),

      // Fn(Integer, String) -> Boolean
      // Any name is accepted before the `(`. `Fn` can't be a keyword here, as
      // it would also match `type_identifier`, see `word`.
      function_type: $ =>
         prec.right(
            seq(
               field('name', $.type_identifier),
               $.function_type_arguments,
               optional($.future_arrow),
            ),
         ),

      function_type_arguments: $ =>
         prec.right(
            seq('(', repeat(choice($._type, ',', /\r?\n/)), optional(')')),
         ),

      maybe_type: $ => seq('maybe', $._type),

      required_type: $ => seq('required', $._type),

      generic_type: $ =>
         seq(field('name', $.type_identifier), $.type_arguments),

      // The closing `>` is optional, so an `Array<` that's still being typed
      // doesn't break everything below it.
      type_arguments: $ =>
         prec.right(
            seq('<', repeat(choice($._type, ',', /\r?\n/)), optional('>')),
         ),

      nested_struct: $ =>
         seq(
            '{',
            repeat(
               choice(
                  $.struct_field,
                  $.spread_type,
                  $.future_arrow,
                  $._attribute_like,
                  ',',
                  /\r?\n/,
               ),
            ),
            '}',
         ),

      // ...ErrTypes
      spread_type: $ => seq('...', $.type_identifier),

      // ────────────────────────────────
      // #aka('workspace:*')
      // #default(1440)
      // #derive(this-thing, that_thing, 'or this string')
      // The parser insists on the `#` and the parentheses, but `aka 'this'`
      // still highlights.
      attribute: $ =>
         prec.right(
            seq('#', $.attribute_name, optional($.attribute_arguments)),
         ),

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

      // ────────────────────────────────

      comment: $ => seq('//', /.*/),
      string: $ => /'[^'\n]*'?|"[^"\n]*"?|`[^`\n]*`?/,
      number: $ => /-?[0-9][0-9_]*(\.[0-9][0-9_]*)?/,
      type_identifier: $ => /[A-Z][a-zA-Z0-9_]*/,
      identifier: $ => /[a-zA-Z_][a-zA-Z0-9_]*/,
   },
})

/**
 * The keyword a declaration starts with, with or without `export`/`publish`
 * in front of it.
 *
 * @param {GrammarSymbols<string>} $
 * @param {string} keyword
 * @param {RuleOrLiteral} atLineStart
 * @param {RuleOrLiteral} afterVisibility
 */
function startsWith($, keyword, atLineStart, afterVisibility) {
   return choice(
      alias(atLineStart, keyword),
      seq($.visibility, alias(afterVisibility, keyword)),
   )
}

//
//
//

/**
 * One word of an import path, shown in the tree as `name`. Keywords are only
 * ordinary words in there.
 *
 * @param {GrammarSymbols<string>} $
 * @param {RuleOrLiteral} name
 */
function pathWord($, name) {
   return alias(
      choice($.identifier, $.path_segment, ...KEYWORDS_AS_NAMES),
      name,
   )
}

//
//
//
