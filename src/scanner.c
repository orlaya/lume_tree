// Finds the keywords that start a declaration, but only where a
// declaration can start: at the beginning of a line, or straight after
// `export`/`publish`.
//
// This can't be done in grammar.js. When tree-sitter hits something it
// doesn't understand it skips ahead to the next token that could start a
// declaration, so the `function` in `transform: function(Integer)` would
// count as one. Only the scanner can see where on the line a word is.
//
// Also finds the newlines in the middle of a chain of checks or a type, and
// where a string in backticks or a list of types ends when it's never closed,
// as only the scanner can look at what comes next without taking it.

#include "tree_sitter/parser.h"

// Same order as `externals` in grammar.js.
enum TokenType {
  LINE_IMPORT,
  LINE_PUBLISH,
  LINE_EXPORT,
  LINE_ENUM,
  LINE_STRUCT,
  LINE_TYPE,
  LINE_CONST,
  LINE_FUNCTION,
  LINE_EDITABLE,
  LINE_CHAIN,
  LINE_UNIT, // only without indentation, the same as the three below
  LINE_SNAP,
  LINE_CUE,
  LINE_NEED,
  NEXT_ENUM,
  NEXT_STRUCT,
  NEXT_TYPE,
  NEXT_CONST,
  NEXT_FUNCTION,
  NEXT_EDITABLE,
  NEXT_CHAIN,
  NEXT_CUE,
  NEXT_NEED,
  CHAIN_NEWLINE,
  ALTERNATIVE_NEWLINE,
  UNCLOSED_TEMPLATE,
  UNCLOSED_TYPES,
  LINE_VARIANT,
  IN_IMPORT_LIST, // never matched, only valid between an import's braces
  ERROR_SENTINEL, // never used in the grammar, so it's only valid during error recovery
};

typedef struct {
  const char *word;
  enum TokenType token;
} Keyword;

static const Keyword LINE_KEYWORDS[] = {
    {"import", LINE_IMPORT},     {"publish", LINE_PUBLISH},
    {"export", LINE_EXPORT},     {"enum", LINE_ENUM},
    {"struct", LINE_STRUCT},     {"type", LINE_TYPE},
    {"const", LINE_CONST},       {"function", LINE_FUNCTION},
    {"editable", LINE_EDITABLE}, {"chain", LINE_CHAIN},
    {"unit", LINE_UNIT},         {"snap", LINE_SNAP},
    {"cue", LINE_CUE},           {"need", LINE_NEED},
};

static const Keyword NEXT_KEYWORDS[] = {
    {"enum", NEXT_ENUM},         {"struct", NEXT_STRUCT},
    {"type", NEXT_TYPE},         {"const", NEXT_CONST},
    {"function", NEXT_FUNCTION}, {"editable", NEXT_EDITABLE},
    {"chain", NEXT_CHAIN},       {"cue", NEXT_CUE},
    {"need", NEXT_NEED},
};

#define COUNT(array) (sizeof(array) / sizeof((array)[0]))
#define LONGEST_KEYWORD 8

//
//
//

static bool is_space(int32_t c) { return c == ' ' || c == '\t'; }

// Not `strcmp`, as Zed only gives scanners a handful of C library functions.
static bool is_same_word(const char *a, const char *b) {
  while (*a && *a == *b) a++, b++;
  return *a == *b;
}

static bool is_line_end(TSLexer *lexer) {
  return lexer->eof(lexer) || lexer->lookahead == '\n' ||
         lexer->lookahead == '\r';
}

// Whether what follows the word shows it's an ordinary name after all:
// `export: 'yes'`, `export = 1`, `export, other }` or `export --> 'x'`.
// In an import list it can also be on a line by itself. Anything else there
// is the next declaration, after an import that hasn't been closed yet.
static bool is_used_as_a_name(TSLexer *lexer, bool in_import_list) {
  while (is_space(lexer->lookahead)) lexer->advance(lexer, false);

  if (in_import_list && is_line_end(lexer)) return true;

  switch (lexer->lookahead) {
    case ':':
    case '=':
    case ',':
    case '}':
    case '-':
      return true;
    default:
      return false;
  }
}

// Rules out `exported`, `export_all`, `function(Integer)` and `struct/path`.
static bool read_word(TSLexer *lexer, char word[LONGEST_KEYWORD + 1]) {
  unsigned length = 0;

  while (lexer->lookahead >= 'a' && lexer->lookahead <= 'z') {
    if (length == LONGEST_KEYWORD) return false;
    word[length++] = (char)lexer->lookahead;
    lexer->advance(lexer, false);
  }

  return length > 0 && (is_space(lexer->lookahead) || is_line_end(lexer));
}

// None of these are ever inside anything, and `unit` and `need` are likely names
// for a variable. On a line of its own in a list or a body, one would look like
// the next declaration. An indented `cue` is always one without a name.
static bool is_only_against_margin(enum TokenType token) {
  return token == LINE_UNIT || token == LINE_SNAP || token == LINE_CUE ||
         token == LINE_NEED;
}

static bool is_in_name(int32_t c) {
  return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
         (c >= '0' && c <= '9') || c == '_';
}

// The types in a `Cue<` or `Fn(` that isn't closed end right before the next
// field, as a lowercase name is a generic otherwise. Only the `:` after it can
// tell, though `gist::Cue` is still a type. Part of the name has been read
// already, so this takes up no space. It's up to the caller to mark the end.
static bool scan_unclosed_types(TSLexer *lexer, const bool *valid_symbols) {
  if (!valid_symbols[UNCLOSED_TYPES] || valid_symbols[ERROR_SENTINEL]) {
    return false;
  }

  while (is_in_name(lexer->lookahead)) lexer->advance(lexer, false);
  if (lexer->lookahead != ':') return false;
  lexer->advance(lexer, false);

  lexer->result_symbol = UNCLOSED_TYPES;
  return lexer->lookahead != ':';
}

static bool scan_keyword(TSLexer *lexer, const bool *valid_symbols,
                         const Keyword *keywords, size_t count) {
  bool in_import_list =
      valid_symbols[IN_IMPORT_LIST] && !valid_symbols[ERROR_SENTINEL];
  bool is_indented = lexer->get_column(lexer) > 0;
  char word[LONGEST_KEYWORD + 1] = {0};

  lexer->mark_end(lexer);
  if (!read_word(lexer, word)) return scan_unclosed_types(lexer, valid_symbols);

  for (size_t i = 0; i < count; i++) {
    if (!valid_symbols[keywords[i].token]) continue;
    if (!is_same_word(word, keywords[i].word)) continue;
    if (is_indented && is_only_against_margin(keywords[i].token)) return false;

    lexer->mark_end(lexer);
    if (is_used_as_a_name(lexer, in_import_list)) return false;
    // `cue { ... }` is a value, only one with a name is a declaration.
    if (keywords[i].token == LINE_CUE && lexer->lookahead == '{') return false;

    lexer->result_symbol = keywords[i].token;
    return true;
  }

  return false;
}

static bool is_declaration_keyword(const char *word) {
  for (size_t i = 0; i < COUNT(LINE_KEYWORDS); i++) {
    if (is_same_word(word, LINE_KEYWORDS[i].word)) return true;
  }

  return false;
}

// Only with no indentation at all, as a string over several lines can have
// any code in it. Its indentation isn't part of it, so there's never a need
// to write one against the margin.
static bool is_declaration_against_margin(TSLexer *lexer) {
  char word[LONGEST_KEYWORD + 1] = {0};
  return read_word(lexer, word) && is_declaration_keyword(word) &&
         !is_used_as_a_name(lexer, false);
}

// A string in backticks that isn't closed ends right before the newline above
// the next declaration, or with the file. So does any `${` that's still open
// in it. The newline isn't taken, as each of them has to end there.
//
// Other newlines depend on the next thing below them, past any blank lines and
// comments. A single dot carries on a chain, but `...Spread` is the next field.
// A `|` or `+` carries on a type, unless it could be the next variant.
// Only takes the one newline, so comments in between are still comments.
static bool scan_line_end(TSLexer *lexer, const bool *valid_symbols) {
  bool in_template = valid_symbols[UNCLOSED_TEMPLATE];
  lexer->mark_end(lexer);

  if (in_template && lexer->eof(lexer)) {
    lexer->result_symbol = UNCLOSED_TEMPLATE;
    return true;
  }

  if (lexer->lookahead == '\r') lexer->advance(lexer, false);
  if (lexer->lookahead != '\n') return false;
  lexer->advance(lexer, false);

  if (in_template && lexer->lookahead >= 'a' && lexer->lookahead <= 'z') {
    if (!is_declaration_against_margin(lexer)) return false;
    lexer->result_symbol = UNCLOSED_TEMPLATE;
    return true;
  }

  if (!valid_symbols[CHAIN_NEWLINE] && !valid_symbols[ALTERNATIVE_NEWLINE]) {
    return false;
  }
  lexer->mark_end(lexer);

  while (!lexer->eof(lexer)) {
    if (is_space(lexer->lookahead) || is_line_end(lexer)) {
      lexer->advance(lexer, false);
    } else if (lexer->lookahead == '/') {
      lexer->advance(lexer, false);
      if (lexer->lookahead != '/') return false;
      while (!is_line_end(lexer)) lexer->advance(lexer, false);
    } else {
      break;
    }
  }

  if (lexer->lookahead == '|' || lexer->lookahead == '+') {
    lexer->result_symbol = ALTERNATIVE_NEWLINE;
    return valid_symbols[ALTERNATIVE_NEWLINE] && !valid_symbols[LINE_VARIANT];
  }

  if (!valid_symbols[CHAIN_NEWLINE] || lexer->lookahead != '.') return false;
  lexer->advance(lexer, false);
  if (lexer->lookahead == '.') return false;

  lexer->result_symbol = CHAIN_NEWLINE;
  return true;
}

//
//
//

void *tree_sitter_lume_external_scanner_create() { return NULL; }

void tree_sitter_lume_external_scanner_destroy(void *payload) {}

unsigned tree_sitter_lume_external_scanner_serialize(void *payload,
                                                     char *buffer) {
  return 0;
}

void tree_sitter_lume_external_scanner_deserialize(void *payload,
                                                   const char *buffer,
                                                   unsigned length) {}

bool tree_sitter_lume_external_scanner_scan(void *payload, TSLexer *lexer,
                                            const bool *valid_symbols) {
  // A scan starts where the last token ended, before any spaces are skipped.
  // Newlines are tokens, so column 0 means only indentation has come before.
  bool at_line_start = lexer->get_column(lexer) == 0;
  bool recovering = valid_symbols[ERROR_SENTINEL];

  // Mid-line, the only way in is the grammar itself asking for what comes
  // after `export`/`publish`. While recovering it asks for everything.
  if (!at_line_start && recovering) return false;

  while (is_space(lexer->lookahead)) lexer->advance(lexer, true);

  if (is_line_end(lexer)) {
    return !recovering && scan_line_end(lexer, valid_symbols);
  }

  if (at_line_start && lexer->lookahead == '|') {
    if (recovering || !valid_symbols[LINE_VARIANT]) return false;
    lexer->advance(lexer, false);
    lexer->mark_end(lexer);
    lexer->result_symbol = LINE_VARIANT;
    return true;
  }

  return at_line_start
             ? scan_keyword(lexer, valid_symbols, LINE_KEYWORDS,
                            COUNT(LINE_KEYWORDS))
             : scan_keyword(lexer, valid_symbols, NEXT_KEYWORDS,
                            COUNT(NEXT_KEYWORDS));
}
