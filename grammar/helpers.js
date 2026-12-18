//! Pieces that several rules share. They're functions as each use fills in
//! something different, like the keyword or the name shown in the tree,
//! and a rule can't be given anything.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

import { KEYWORDS_AS_NAMES } from './keywords.js'

/**
 * The keyword a declaration starts with, with or without `export`/`publish`
 * in front of it.
 *
 * @param {GrammarSymbols<string>} $
 * @param {string} keyword
 * @param {RuleOrLiteral} atLineStart
 * @param {RuleOrLiteral} afterVisibility
 */
export function startsWith($, keyword, atLineStart, afterVisibility) {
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
 * @param {SymbolRule<string>} name
 */
export function pathWord($, name) {
   return alias(
      choice($.identifier, $.path_segment, ...KEYWORDS_AS_NAMES),
      name,
   )
}
