//! The plain tokens every other file uses. When two tokens match the same
//! text, the one defined first wins. `identifier` matches nearly anything,
//! so it has to stay last in here, and these have to be spread in after
//! all the other rules.

/// <reference types="../_config/tree-sitter-types.d.ts" />
// @ts-check

/** @type {Record<string, RuleBuilder<string>>} */
export const tokens = {
   comment: $ => seq('//', /.*/),
   number: $ => /-?[0-9][0-9_]*(\.[0-9][0-9_]*)?/,
   type_identifier: $ => /[A-Z][a-zA-Z0-9_]*/,
   identifier: $ => /[a-zA-Z_][a-zA-Z0-9_]*/,
}
