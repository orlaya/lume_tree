// Finds the keywords that start a declaration, but only where a
// declaration can start: at the beginning of a line, or straight after
// `export`/`publish`.
//
// This can't be done in grammar.js. When tree-sitter hits something it
// doesn't understand it skips ahead to the next token that could start a
// declaration, so the `function` in `transform: function(Integer)` would
// count as one. Only the scanner can see where on the line a word is.
//
// Also finds the newlines in the middle of a chain of checks, as only the
// scanner can look at what's on the lines below.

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
  NEXT_ENUM,
  NEXT_STRUCT,
  NEXT_TYPE,
  NEXT_CONST,
  NEXT_FUNCTION,
  NEXT_EDITABLE,
  CHAIN_NEWLINE,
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
    {"editable", LINE_EDITABLE},
};

static const Keyword NEXT_KEYWORDS[] = {
    {"enum", NEXT_ENUM},         {"struct", NEXT_STRUCT},
    {"type", NEXT_TYPE},         {"const", NEXT_CONST},
    {"function", NEXT_FUNCTION}, {"editable", NEXT_EDITABLE},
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

static bool scan_keyword(TSLexer *lexer, const bool *valid_symbols,
                         const Keyword *keywords, size_t count) {
  bool in_import_list =
      valid_symbols[IN_IMPORT_LIST] && !valid_symbols[ERROR_SENTINEL];
  char word[LONGEST_KEYWORD + 1] = {0};
  unsigned length = 0;

  while (lexer->lookahead >= 'a' && lexer->lookahead <= 'z') {
    if (length == LONGEST_KEYWORD) return false;
    word[length++] = (char)lexer->lookahead;
    lexer->advance(lexer, false);
  }

  // Rules out `exported`, `export_all`, `function(Integer)` and `struct/path`.
  if (length == 0 || !(is_space(lexer->lookahead) || is_line_end(lexer))) {
    return false;
  }

  for (size_t i = 0; i < count; i++) {
    if (!valid_symbols[keywords[i].token]) continue;
    if (!is_same_word(word, keywords[i].word)) continue;

    lexer->mark_end(lexer);
    if (is_used_as_a_name(lexer, in_import_list)) return false;

    lexer->result_symbol = keywords[i].token;
    return true;
  }

  return false;
}

// A newline belongs to a chain when the next thing below it, past any blank
// lines and comments, is a single dot. `...Spread` is the next field instead.
// Only takes the one newline, so comments in between are still comments.
static bool scan_chain_newline(TSLexer *lexer) {
  if (lexer->lookahead == '\r') lexer->advance(lexer, false);
  if (lexer->lookahead != '\n') return false;
  lexer->advance(lexer, false);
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

  if (lexer->lookahead != '.') return false;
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
    return valid_symbols[CHAIN_NEWLINE] && !recovering &&
           scan_chain_newline(lexer);
  }

  return at_line_start
             ? scan_keyword(lexer, valid_symbols, LINE_KEYWORDS,
                            COUNT(LINE_KEYWORDS))
             : scan_keyword(lexer, valid_symbols, NEXT_KEYWORDS,
                            COUNT(NEXT_KEYWORDS));
}
