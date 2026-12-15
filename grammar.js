/// <reference types="./_config/tree-sitter-types.d.ts" />
// @ts-check

const DECLARATION_KEYWORDS = [
   'import',
   'publish',
   'pub',
   'enum',
   'struct',
   'const',
   'fn',
   'mutable',
]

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
// clearly what's meant. Any new keyword needs to end up in here too.
const KEYWORDS_AS_NAMES = [
   ...DECLARATION_KEYWORDS,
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

   // Makes keywords only match whole words, so `in` never matches `inside`.
   // Tree-sitter silently drops this for any keyword that another token could
   // also match, so `path_segment` and `attribute_arg` must never match a
   // plain word, they leave those to `identifier`.
   word: $ => $.identifier,

   // Bare `pub`/`publish` on its own line overlaps with every declaration
   // that takes an optional visibility prefix — GLR explores both paths and
   // the longest match wins (combined decl preferred when the keyword follows).
   conflicts: $ => [
      [$.publish_statement, $.visibility],
      [$._definition, $.enum_declaration],
      [$._definition, $.struct_declaration],
      [$._definition, $.const_declaration],
      [$._definition, $.fn_declaration],
      [$._definition, $.mutable_declaration],
      // A keyword inside an unclosed struct is either a field name or the
      // start of the next declaration, only what follows it can tell.
      [$.struct_body],
   ],

   rules: {
      source_file: $ => repeat(choice($._definition, /\r?\n/)),

      _definition: $ =>
         choice(
            $.import_statement,
            $.publish_statement,
            $.enum_declaration,
            $.struct_declaration,
            $.const_declaration,
            $.fn_declaration,
            $.mutable_declaration,
            $.future_keyword,
            $.future_for_each,
            $.future_operator,
            $.visibility,
            $._attribute_like,
         ),

      _attribute_like: $ => choice($.attribute, $.builtin_attribute),

      // ────────────────────────────────
      // import orlaya/gist::{ User, Result, MAX_SIZE, do_thing }
      import_statement: $ =>
         prec.right(
            seq(
               'import',
               field('path', $.import_path),
               optional(
                  seq(
                     '::',
                     optional(
                        seq(
                           '{',
                           repeat(choice($._imported_item, ',', /\r?\n/)),
                           optional('}'),
                        ),
                     ),
                  ),
               ),
            ),
         ),

      // ────────────────────────────────
      // publish types/catalogs::{ PNPM_CATALOGS, PNPM_SETTINGS }
      // Mirrors import_statement — re-export form used in `pub.lm` barrel files.
      publish_statement: $ =>
         prec.right(
            seq(
               'publish',
               field('path', $.import_path),
               optional(
                  seq(
                     '::',
                     optional(
                        seq(
                           '{',
                           repeat(choice($._imported_item, ',', /\r?\n/)),
                           optional('}'),
                        ),
                     ),
                  ),
               ),
            ),
         ),

      _imported_item: $ =>
         choice(
            alias($.identifier, $.imported_name),
            $.imported_attribute_namespace,
         ),

      imported_attribute_namespace: $ =>
         seq('#', field('name', $.attribute_name)),

      // pub = package-wide visibility, publish = external/public API.
      visibility: $ => choice('pub', 'publish'),

      // ────────────────────────────────
      // Stubs for keywords that don't have full grammar yet — just the leading
      // keyword (plus optional visibility) so Zed highlights them while we
      // prototype. Replace with real declaration rules when the language grows.
      const_declaration: $ =>
         prec.right(seq(optional($.visibility), 'const')),
      fn_declaration: $ => prec.right(seq(optional($.visibility), 'fn')),
      mutable_declaration: $ =>
         prec.right(seq(optional($.visibility), 'mutable')),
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

      future_operator: $ => choice('-->', '>>', '...'),

      // Forms:
      //   file/path                 — regular
      //   ./file/path, ../file/path — relative (. or .. max)
      //   #/aliased/path            — alias (# highlighted specially)
      //   @scope/pkg                — npm-style scoped
      // The prefix is just the special char(s); the / and the rest are body.
      // This keeps path slashes visually consistent and lets the parser accept
      // in-progress paths like `import .` or `import #` mid-typing.
      import_path: $ =>
         choice(
            seq($.path_alias_prefix, optional($.path_body)),
            seq($.path_relative_prefix, optional($.path_body)),
            $.path_body,
         ),

      path_alias_prefix: $ => '#',
      path_relative_prefix: $ => /\.\.?/,
      path_body: $ =>
         choice(
            repeat1($._slash_segment),
            seq($._segment, repeat($._slash_segment)),
         ),

      _slash_segment: $ =>
         prec.right(seq('/', optional($._nested_segment))),

      _segment: $ =>
         choice(alias($.identifier, $.path_segment), $.path_segment),

      // Straight after a `/` a keyword can only be part of the path.
      _nested_segment: $ =>
         choice(
            $._segment,
            alias(choice(...KEYWORDS_AS_NAMES), $.path_segment),
         ),

      // Segments that aren't a plain word: `@scope`, `some-folder`, `2024`.
      path_segment: $ =>
         /([a-zA-Z_][a-zA-Z0-9_]*[\-.@]|[0-9@])[\w\-.@]*/,

      // ────────────────────────────────
      // enum ErrTypes { ... }
      // Optional leading pub/publish = visibility.
      enum_declaration: $ =>
         seq(
            optional($.visibility),
            'enum',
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
      variant: $ =>
         prec.right(
            seq(
               '|',
               field('name', $.type_identifier),
               optional($.variant_params),
               optional($._attribute_like),
               optional(','),
            ),
         ),

      variant_params: $ =>
         seq('{', commaSep(choice($.spread_type, $.named_field, $._type)), '}'),

      named_field: $ =>
         seq(field('name', $._field_name), ':', field('type', $._type)),

      // ────────────────────────────────
      // struct Result { ... }
      // Optional leading pub/publish = visibility.
      struct_declaration: $ =>
         seq(
            optional($.visibility),
            'struct',
            optional(field('name', $.type_identifier)),
            optional($.struct_body),
         ),

      struct_body: $ =>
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
               optional($._attribute_like),
               optional(','),
            ),
         ),

      // ────────────────────────────────
      // Types

      _type: $ =>
         choice(
            $.maybe_type,
            $.required_type,
            $.generic_type,
            $.nested_struct,
            $.type_identifier,
         ),

      maybe_type: $ => seq('maybe', $._type),

      required_type: $ => seq('required', $._type),

      generic_type: $ =>
         seq(field('name', $.type_identifier), $.type_arguments),

      type_arguments: $ => seq('<', commaSep($._type), '>'),

      nested_struct: $ =>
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
            '}',
         ),

      // ...ErrTypes
      spread_type: $ => seq('...', $.type_identifier),

      // ────────────────────────────────
      // #aka('workspace:*')
      // #derive(this-thing, that_thing, 'or this string')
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
            seq('(', commaSep($.attribute_value), ')'),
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

      attribute_value: $ =>
         choice(
            $.string,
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
      string: $ => /'[^'\n]*'?|"[^"\n]*"?/,
      type_identifier: $ => /[A-Z][a-zA-Z0-9_]*/,
      identifier: $ => /[a-zA-Z_][a-zA-Z0-9_]*/,
   },
})

/**
 * @param {RuleOrLiteral} rule
 */
function commaSep(rule) {
   return optional(seq(rule, repeat(seq(',', rule))))
}

//
//
//
