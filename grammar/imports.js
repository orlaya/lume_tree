//! `import` and `publish` share everything after the keyword, so they and
//! their paths are kept together. LMY writes its paths the same way but
//! has its own grammar, so a change to a path in here has to be made by
//! hand over there too.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

import { pathWord } from './helpers.js'
import { KEYWORDS_AS_NAMES } from './keywords.js'

/** @type {Record<string, RuleBuilder<string>>} */
export const imports = {
   // import orlaya/gist::{ User, Result, MAX_SIZE, do_thing }
   // import orlaya/gist/cue/fibre::{ Queue, queue }
   // import orlaya/basis as base
   import_statement: $ =>
      prec.right(seq(alias($._line_import, 'import'), $._import_from)),

   // publish ./types/catalogs::{ PNPM_CATALOGS, PNPM_SETTINGS }
   // Mirrors import_statement — re-export form used in `pub.lm` barrel files.
   publish_statement: $ =>
      prec.right(seq(alias($._line_publish, 'publish'), $._import_from)),

   _import_from: $ =>
      prec.right(
         seq(
            field('path', $.import_path),
            optional(
               choice(
                  seq(
                     '::',
                     optional($.second_separator),
                     optional($._import_names),
                  ),
                  $._module_rename,
               ),
            ),
         ),
      ),

   // The `as base` in `import orlaya/basis as base`, a whole module under a
   // name of its own. Without it, it's named after the last part of the path.
   _module_rename: $ =>
      prec.right(
         seq(
            'as',
            optional(
               field(
                  'rename',
                  alias(
                     choice(
                        $.identifier,
                        $.type_identifier,
                        ...KEYWORDS_AS_NAMES,
                     ),
                     $.module_name,
                  ),
               ),
            ),
         ),
      ),

   // The `gist::` in `orlaya::gist::{ T }`. There can only be one `::`, so
   // this is left without a colour to look as broken as it is.
   second_separator: $ => /[\w\-.@\/]+::/,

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
         $._imported_name,
         $.imported_rename,
         $.imported_attribute_namespace,
         $._in_import_list,
      ),

   _imported_name: $ =>
      alias(
         choice($.identifier, $.type_identifier, ...KEYWORDS_AS_NAMES),
         $.imported_name,
      ),

   // `{ Can as BasisCan }`. Commas are optional, so `Can as BasisCan` could
   // also be three names, the precedence is what makes it one.
   imported_rename: $ =>
      prec.right(
         1,
         seq(
            field('name', $._imported_name),
            'as',
            optional(field('rename', $._imported_name)),
         ),
      ),

   imported_attribute_namespace: $ =>
      seq('#', field('name', $.attribute_name)),

   //
   //
   //

   // Forms:
   //   lume/some/path            — package
   //   #some/path                — from the root of the package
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
               seq($.path_alias_prefix, optional(pathWord($, $.path_name))),
               pathWord($, $.path_name),
            ),
            optional(':'), // half-typed, `import node:`
            optional($.path_body),
         ),
      ),

   path_alias_prefix: $ => '#',
   path_relative_prefix: $ => /\.\.?/,

   path_body: $ => prec.right(repeat1($._slash_segment)),

   _slash_segment: $ =>
      prec.right(
         seq('/', optional(pathWord($, $.path_segment)), optional(':')),
      ),

   // Segments that aren't a plain word: `@scope`, `some-folder`, `2024`,
   // `node:fs`. A `:` needs something after it, so that the `::` before the
   // names is never part of one.
   path_segment: $ =>
      /([a-zA-Z_][a-zA-Z0-9_]*([\-.@]|:[\w@])|[0-9@])([\w\-.@]|:[\w@])*/,
}
