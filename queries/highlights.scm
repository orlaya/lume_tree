
; Names with `.lume` in them are our own, so a theme can colour Lume without
; changing any other language. Without a colour of its own, Zed uses the part
; before the dot: `function.lume.step`, then `function`. Nothing's inherited, so
; a theme has to set the weight and italics again too, not only the colour.

;
;
; Comments
; ————————————————————————
(comment) @comment


;
;
; Keywords
; ————————————————————————
"enum" @keyword
"struct" @keyword
"type" @keyword
"maybe" @keyword
"required" @keyword
"import" @keyword
"const" @keyword
"function" @keyword
"editable" @keyword
"cue" @keyword
"need" @keyword
"annotation" @keyword
"satisfies" @keyword.lume.sub
(valid_on ["valid" "on"] @keyword.lume.sub)
(future_keyword) @keyword
(future_for_each ["for" "each" "in"] @keyword)
(visibility) @keyword
(publish_statement "publish" @keyword)


;
;
; Imports
; ————————————————————————

(import_statement "::" @punctuation.delimiter)
(import_statement "{" @punctuation.bracket)
(import_statement "}" @punctuation.bracket)
(import_statement "," @punctuation.delimiter)

(publish_statement "::" @punctuation.delimiter)
(publish_statement "{" @punctuation.bracket)
(publish_statement "}" @punctuation.bracket)
(publish_statement "," @punctuation.delimiter)

; The package, or the first folder from the root, is the part to look for,
; so everything up to the first slash stands out.
(path_name) @label
(path_segment) @string.special
(path_body "/" @punctuation.delimiter)

; Only for one that's still being typed, `import node:`. Any other is already
; part of the name or segment it's in.
(import_path ":" @label)
(path_body ":" @string.special)

(import_path
  (path_alias_prefix) @operator)

(import_path
  (path_relative_prefix) @punctuation.special)

; Case-based highlighting for imported names
; Lowercase start → variable
((imported_name) @variable
  (#match? @variable "^[a-z_]"))

; Uppercase start → type (PascalCase and ALL_CAPS initially)
((imported_name) @type.lume.enum
  (#match? @type.lume.enum "^[A-Z]"))

; All-caps → constant (wins over @type.lume.enum because it's later)
((imported_name) @constant
  (#match? @constant "^[A-Z][A-Z0-9_]*$"))

; `as` is only ever a keyword in an import, anywhere else it's a name.
(import_statement "as" @keyword)
(publish_statement "as" @keyword)
(imported_rename "as" @keyword)

; The same colour as where it's used, the `base` in `base::Can`.
(module_name) @variable

(imported_attribute_namespace "#" @operator)
(imported_attribute_namespace
  (attribute_name) @attribute)


;
;
; Declarations
; ————————————————————————

(enum_declaration
  name: (type_identifier) @constructor.lume.declaration)

(struct_declaration
  name: (type_identifier) @constructor.lume.declaration)

(type_declaration
  name: (type_identifier) @constructor.lume.declaration)

(type_declaration
  "=" @operator)

(type_declaration
  type: (type_identifier) @type.lume.enum)

(type_match "match" @keyword)


;
;
; Variants
; ————————————————————————

; Only where the enum is defined. Using one, `Status.Pending`, is a `.variant`,
; see the values below.
(variant
  name: (type_identifier) @constructor.lume.declaration)


;
;
; Chains
; ————————————————————————

"chain" @keyword
"partial" @keyword
(chain_body ["otherwise" "or"] @keyword)
(chain_match "match" @keyword)
(chain_match (identifier) @variable)

(chain_declaration
  name: (identifier) @function)

(chain_declaration
  name: (type_identifier) @function.lume.partial)

; A step that takes nothing is `.bare`, it's only there to read well. Same for
; using them, see the checks below.
(step_name) @function.lume.step.bare
((step_name) @function.lume.step
  .
  (parameters))

; What these say is about the step after them.
(chain_body "maybe" @keyword.lume.sub)
((step_name) @keyword.lume.sub
  (#any-of? @keyword.lume.sub "many" "each" "either"))

(partial_name) @function.lume.partial
; What a `match` is checking for, `NullableColumn --> ...`
(chain_body (type_identifier) @constructor.lume.enum)

(chain_body
  "{" @punctuation.bracket)

(chain_body
  "}" @punctuation.bracket)


;
;
; Functions
; ————————————————————————

(function_declaration
  name: (identifier) @function)

; Only the names, a comment in one that isn't closed is still a comment.
(type_parameters [(identifier) (type_identifier)] @type.lume.generic)

(parameter
  name: (identifier) @property
  ":" @punctuation.delimiter)

(parameter
  type: (type_identifier) @type.lume.enum)

(type_parameters
  "<" @punctuation.bracket)

(type_parameters
  ">" @punctuation.bracket)

(parameters
  "(" @punctuation.bracket)

(parameters
  ")" @punctuation.bracket)

(destructured_parameter
  "{" @punctuation.bracket)

(destructured_parameter
  "}" @punctuation.bracket)


;
;
; Cues
; ————————————————————————

(cue_declaration
  name: (identifier) @function)

(need_declaration
  name: (identifier) @variable)

(need_declaration
  ":" @punctuation.delimiter)

(need_declaration
  type: (type_identifier) @type.lume.enum)


;
;
; Values
; ————————————————————————

(const_declaration
  name: (_) @variable)

(const_declaration
  "=" @operator)

(editable_declaration
  name: (_) @variable)

(editable_declaration
  "=" @operator)

(key
  (identifier) @property
  ":" @punctuation.delimiter)

; `@constructor.lume` is for values, `@type.lume` is for types. In both, `.enum`
; is the `Db` in `Db.Text` and `.variant` is the `Text`.
(reference (type_identifier) @constructor.lume.enum)

; Without a dot it's only a variant when it's given something,
; `EditRequires(...)`. On its own it stays an `.enum`, `Draft --> ...`.
(reference . (type_identifier) @constructor.lume.variant . (arguments))

; These two are part of the language, so they're apart from every other name.
; Without a colour of their own they look like any other variant.
((reference . (type_identifier) @constructor.lume.variant.builtin .)
  (#any-of? @constructor.lume.variant.builtin "Nothing" "Something"))
((reference . (type_identifier) @constructor.lume.variant.builtin . (arguments))
  (#any-of? @constructor.lume.variant.builtin "Nothing" "Something"))

; The rest of `type Price = Fixed | Tiered` isn't part of its declaration, the
; grammar only sees loose values after the first name.
(source_file
  (value_operator "|")
  .
  (reference (type_identifier) @type.lume.enum))

(reference (identifier) @variable)

; A name with capitals after a dot is a tag or a variant, `Db.Text` and
; `Status.Pending` look the same from here.
(member "." @punctuation.delimiter)
(member_name) @property
((member_name) @constructor.lume.variant
  (#match? @constructor.lume.variant "^[A-Z]"))

; After a `::` it's a name of its own that's from a package, `gist::Order.Placed`
(member "::" (member_name) @variable)
((member "::" (member_name) @constructor.lume.enum)
  (#match? @constructor.lume.enum "^[A-Z]"))

; In a `type ... = match`, and in the checks on a `type`, they're all types
; instead of values. A query can't say "anywhere inside", so each place one can
; be is spelled out: on its own, in a list, or in the arguments of either.
(type_match
  (object [
    (reference (type_identifier) @type.lume.enum)
    (list (reference (type_identifier) @type.lume.enum))
    (reference (arguments (reference (type_identifier) @type.lume.enum)))
    (list (reference (arguments (reference (type_identifier) @type.lume.enum))))
  ]))

(type_match
  (object [
    (reference (member (member_name) @type.lume.variant))
    (list (reference (member (member_name) @type.lume.variant)))
    (reference (arguments (reference (member (member_name) @type.lume.variant))))
    (list (reference (arguments (reference (member (member_name) @type.lume.variant)))))
  ])
  (#match? @type.lume.variant "^[A-Z]"))

; `type UniqueColumn = Column.includes(Db.Unique)`. The checks on a field are
; left out, what they take is a value.
(type_declaration
  (check
    (check_arguments [
      (reference (type_identifier) @type.lume.enum)
      (list (reference (type_identifier) @type.lume.enum))
      (reference (arguments (reference (type_identifier) @type.lume.enum)))
      (list (reference (arguments (reference (type_identifier) @type.lume.enum))))
    ])))

(type_declaration
  (check
    (check_arguments [
      (reference (member (member_name) @type.lume.variant))
      (list (reference (member (member_name) @type.lume.variant)))
      (reference (arguments (reference (member (member_name) @type.lume.variant))))
      (list (reference (arguments (reference (member (member_name) @type.lume.variant)))))
    ]))
  (#match? @type.lume.variant "^[A-Z]"))

; Whatever is right before the parentheses is what's being called.
(reference
  (identifier) @function
  .
  (arguments))

(reference
  (member
    (member_name) @function
    (#match? @function "^[a-z_]"))
  .
  (arguments))

(future_for_each (identifier) @variable)

; `cue::when_using(...)` and `Failed::{ reason } --> ...`
"::" @punctuation.delimiter

(value_operator) @operator
(spread "..." @operator)

; `(seeds| cost * seeds)`. Anywhere but in parentheses it's an ordinary `|`.
(lambda_pipe) @operator
(arguments (lambda_pipe) @punctuation.lume.lambda)
(check_arguments (lambda_pipe) @punctuation.lume.lambda)

; What a lambda is given, `(total, item| ...)` and `({ id, name }| ...)`. Only
; where it's named, using it in the body is the same as any other variable.
(arguments
  "("
  .
  (reference . (identifier) @variable.parameter.lume .)
  .
  ("," . (reference . (identifier) @variable.parameter.lume .))*
  .
  (lambda_pipe))

(arguments
  (object (reference . (identifier) @variable.parameter.lume .))
  .
  (lambda_pipe))

; The wildcard, `[Mine, __] --> ...`. Two underscores or more, a single `_` is
; only a name.
((reference . (identifier) @operator .)
  (#match? @operator "^__+$"))

; `match column includes { ... }`. Only a name to the grammar, so it's only a
; keyword right after what's being matched on, `match includes { ... }` is
; matching on something called `includes`.
(type_match
  (reference)
  .
  (identifier) @keyword.lume.sub
  (#eq? @keyword.lume.sub "includes"))

(_
  (future_keyword) @_match
  .
  (reference)
  .
  (reference . (identifier) @keyword.lume.sub .)
  .
  (object)
  (#eq? @_match "match")
  (#eq? @keyword.lume.sub "includes"))

(list
  "[" @punctuation.bracket)

(list
  "]" @punctuation.bracket)

(object
  "{" @punctuation.bracket)

(object
  "}" @punctuation.bracket)

(arguments
  "(" @punctuation.bracket)

(arguments
  ")" @punctuation.bracket)


;
;
; Fields
; ————————————————————————

(struct_field
  name: (identifier) @property
  ":" @punctuation.delimiter)

(named_field
  name: (identifier) @property
  ":" @punctuation.delimiter)


;
;
; Types
; ————————————————————————

(generic_type
  name: (type_identifier) @type.lume.enum)

(maybe_type
  (type_identifier) @type.lume.enum)

(required_type
  (type_identifier) @type.lume.enum)

(type_arguments
  (type_identifier) @type.lume.enum)

(nested_struct
  (struct_field
    type: (type_identifier) @type.lume.enum))

(struct_field
  type: (type_identifier) @type.lume.enum)

(named_field
  type: (type_identifier) @type.lume.enum)

(function_type
  name: (type_identifier) @type.lume.enum)

(function_type_arguments
  (type_identifier) @type.lume.enum)

(future_arrow
  (type_identifier) @type.lume.enum)

(satisfies
  type: (type_identifier) @type.lume.enum)

; Where a `need enum` can have more added, the same colour as the `__` in
; a pattern.
(wildcard) @operator

; `DbError.QueryFailed`
(variant_type
  (type_identifier) @type.lume.enum)
(variant_type "." @punctuation.delimiter)
(variant_type
  (member_name) @type.lume.variant)

; `Integer | String` and `Identity + Database`
(type_alternative
  (type_identifier) @type.lume.enum)
(type_alternative ["|" "+"] @operator)

; In a type, a lowercase name is always a generic. What's given to anything but
; an `Fn` is a value though, `StatusOf(column)`. One with parentheses isn't a
; type at all, `function(Integer)`, so it's left without a colour.
(lowercase_type
  . (identifier) @type.lume.generic .)
(lowercase_type
  (type_identifier) @type.lume.enum)
(function_type_arguments
  (lowercase_type (identifier) @variable))
((function_type
  name: (type_identifier) @_name
  (function_type_arguments
    (lowercase_type (identifier) @type.lume.generic)))
  (#eq? @_name "Fn"))

; The package in `gist::Cue`
(lowercase_type
  (identifier) @variable
  .
  "::")

(attribute_value
  (type_identifier) @type.lume.enum)


;
;
; Spread
; ————————————————————————

(spread_type "..." @operator)
(spread_type (type_identifier) @type.lume.enum)


;
;
; Attributes
; ————————————————————————

(attribute "#" @operator)
(attribute_name) @attribute

(attribute_arguments
  "(" @punctuation.bracket)

(attribute_arguments
  ")" @punctuation.bracket)

(attribute_arg) @property
(attribute_list_delimiter) @punctuation.delimiter

; Where one is declared, `annotation #aka(...)`. After `attribute_name` above,
; so it wins over the plain `@attribute` of one that's used.
(annotation_declaration "#" @operator)
(annotation_declaration
  name: (attribute_name) @attribute.lume.declaration)
(annotation_declaration ":" @punctuation.delimiter)
(annotation_declaration
  type: (type_identifier) @type.lume.enum)
(valid_on
  type: (type_identifier) @type.lume.enum)


;
;
; Checks
; ————————————————————————

(check "." @punctuation.delimiter)
(check_name) @function

; A chain's steps, `.is_null.its(...)`
(reference
  (check
    name: (check_name) @function.lume.step.bare))

(reference
  (check
    name: (check_name) @function.lume.step
    (check_arguments)))

; On a type it says what's allowed, `String.max(20)`, nothing is being called.
(type_declaration (check name: (check_name) @function.lume.check))
(struct_field (check name: (check_name) @function.lume.check))
(named_field (check name: (check_name) @function.lume.check))
(parameter (check name: (check_name) @function.lume.check))
(future_arrow (check name: (check_name) @function.lume.check))
(need_declaration (check name: (check_name) @function.lume.check))
(type_alternative (check name: (check_name) @function.lume.check))

; `--> Decimal.places(2)` in a `type ... = match` looks like a call from here.
; Each place is spelled out again, the same as for the types in the values above.
(type_match
  (object [
    (reference [((member (member_name) @function.lume.check) . (arguments)) (check name: (check_name) @function.lume.check)])
    (list (reference [((member (member_name) @function.lume.check) . (arguments)) (check name: (check_name) @function.lume.check)]))
    (reference (arguments (reference [((member (member_name) @function.lume.check) . (arguments)) (check name: (check_name) @function.lume.check)])))
    (list (reference (arguments (reference [((member (member_name) @function.lume.check) . (arguments)) (check name: (check_name) @function.lume.check)]))))
  ])
  (#match? @function.lume.check "^[a-z_]"))

(type_declaration
  (check
    (check_arguments [
      (reference [((member (member_name) @function.lume.check) . (arguments)) (check name: (check_name) @function.lume.check)])
      (list (reference [((member (member_name) @function.lume.check) . (arguments)) (check name: (check_name) @function.lume.check)]))
      (reference (arguments (reference [((member (member_name) @function.lume.check) . (arguments)) (check name: (check_name) @function.lume.check)])))
      (list (reference (arguments (reference [((member (member_name) @function.lume.check) . (arguments)) (check name: (check_name) @function.lume.check)]))))
    ]))
  (#match? @function.lume.check "^[a-z_]"))

(check_arguments
  "(" @punctuation.bracket)

(check_arguments
  ")" @punctuation.bracket)


;
;
; Strings & numbers
; ————————————————————————

(string) @string
(string_escape) @string.escape
(escaped_backslash (escape_marker) @string.escape)

; `${name}` in backticks. What's inside is code, so it has its own colours.
(interpolation) @embedded
(interpolation ["${" "}"] @punctuation.lume.interpolation)

(number) @number


;
;
; Punctuation
; ————————————————————————

(enum_body
  "{" @punctuation.bracket)

(enum_body
  "}" @punctuation.bracket)

; A stray dot, still a mistake but not left without a colour
(enum_body
  "." @punctuation.delimiter)

(struct_body
  "{" @punctuation.bracket)

(struct_body
  "}" @punctuation.bracket)

(nested_struct
  "{" @punctuation.bracket)

(nested_struct
  "}" @punctuation.bracket)

(variant_params
  "{" @punctuation.bracket)

(variant_params
  "}" @punctuation.bracket)

(type_arguments
  "<" @punctuation.bracket)

(type_arguments
  ">" @punctuation.bracket)

(function_type_arguments
  "(" @punctuation.bracket)

(function_type_arguments
  ")" @punctuation.bracket)

; Left over from a body that ended early
(source_file ["]" "}"] @punctuation.bracket)

"," @punctuation.delimiter
"|" @operator
"-->" @operator.lume.arrow
"->" @operator.lume.arrow

;
;
; Tests

"unit" @keyword
"snap" @keyword
(snap_declaration "capture" @keyword.lume.sub)

(unit_declaration name: (identifier) @function)
(unit_declaration name: (type_identifier) @type.lume.enum)
(snap_declaration name: (identifier) @function)
(snap_declaration name: (type_identifier) @type.lume.enum)

; Only names to the grammar, so the space after one is what tells `x equals (y)`
; apart from calling something, `includes(names, 'Poppy')`.
(unit_declaration
  (object
    ((reference . (identifier) @keyword.lume.sub) @_comparison
      (#match? @_comparison "^(equals|matches|includes)([ \t]|$)"))))

;
;
; Built-in types
; ————————————————————————

((type_identifier) @type.builtin.lume
  (#any-of? @type.builtin.lume
     "String" "Integer" "Decimal" "BigInteger" "Boolean" "Array" "Pairs" "Set" "Fn"
     "Cue" "NA" "FilePath" "Glob" "Version"))

; A variant can share a built-in type's name without being it, `| Integer`.
(variant
  name: (type_identifier) @constructor.lume.declaration)

; As a value it looks like `Nothing`, `return NA`.
((reference . (type_identifier) @constructor.lume.variant.builtin .)
  (#eq? @constructor.lume.variant.builtin "NA"))
