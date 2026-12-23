# ROADMAP.md

Plan and progress of `csharp2js`. Phases are done in order, because each one
needs the previous ones. No item is left behind: an item that cannot be done
is moved, with the reason, to Phase 12 (limits) or Phase 13 (field tests).

At the end of every phase and sub-phase: run the tests, update this file, send
a screenshot, then ask whether to commit only or to commit and push.

Legend: `[x]` done, `[ ]` to do

---

## Overall status

| #  | Phase                                     | Status      |
| -- | ----------------------------------------- | ----------- |
| 0  | Project setup                             | Done        |
| 1  | Scope definition                          | In progress |
| 2  | First runnable program                    | Not started |
| 3  | Lexer and preprocessing directives        | Not started |
| 4  | Parser and AST                            | Not started |
| 5  | Semantic analysis                         | Not started |
| 6  | Lowering and code generation              | Not started |
| 7  | Runtime and base class library            | Not started |
| 8  | Advanced language features                | Not started |
| 9  | Minifier and source maps                  | Not started |
| 10 | JavaScript interoperability               | Not started |
| 11 | Quality, documentation, npm readiness     | Not started |
| 12 | Limits assessment                         | Not started |
| 13 | Final field tests                         | Not started |

---

## Phase 0: Project setup

- [x] `AGENTS.md`, translated into English.
- [x] GPL-3.0 `LICENSE`, identical to that of cpp2js.
- [x] `README.md` and `ROADMAP.md`.
- [x] `package.json` with the foundations for npm: `bin`, `files`, `engines`,
  tests run before publishing.
- [x] Runnable command line with the flags of cpp2js, `--help` and `--version`.
- [x] Loading of the input files.
- [x] Diagnostics, source positions, test runner, fixtures and ES5 check,
  adapted from cpp2js.

## Phase 1: Scope definition

Decisions to take with the project owner.

- [x] Reference version: C# 7.3.
- [x] `-I` removed.
- [ ] Subset of C# 7.3 supported first.
- [ ] Confirm the meaning of `--exports` for C#.
- [ ] Numeric semantics: `int` overflow, `checked`, `long`, `decimal`.
- [ ] `string` and `char` representation.
- [ ] `struct` copy semantics.
- [ ] Private and protected members in the output.
- [ ] Base classes of .NET to provide first.

## Phase 2: First runnable program

A thin slice of the whole pipeline, so that real programs run as soon as
possible. Later phases widen each stage.

- [ ] 2.1 Lexer and parser for a class with a static `Main` and method calls.
- [ ] 2.2 Minimal binding, with errors for unknown names.
- [ ] 2.3 ES5 output and bundle that calls `Main`; `examples/hello` runs in
  Node.js and in a browser.
- [ ] 2.4 Local variables, `int`, `string`, `bool`, operators, `if`, loops,
  static methods.
- [ ] 2.5 `--verbose` prints the phases and the files written.

## Phase 3: Lexer and preprocessing directives

- [ ] Every token of C# 7.3, including verbatim and interpolated strings, digit
  separators and binary literals.
- [ ] `#if`, `#elif`, `#else`, `#endif`, `#define`, `#undef`, with `-D` and `-U`.
- [ ] `#region`, `#error`, `#warning`, `#line`, `#pragma`.

## Phase 4: Parser and AST

- [ ] Namespaces, `using` directives, attributes.
- [ ] Classes, structs, interfaces, enums, delegates and all their members.
- [ ] Statements.
- [ ] Expressions with full precedence and associativity.
- [ ] Generics syntax, including the `<` ambiguity.
- [ ] Error recovery.

## Phase 5: Semantic analysis

- [ ] Declarations of all the files collected before any body is bound: in C#
  the order of declarations and files does not matter.
- [ ] Type system, conversions, constant evaluation.
- [ ] Name lookup and accessibility.
- [ ] Overload resolution, optional and named arguments, `params`, `ref`, `out`.
- [ ] Inheritance, interfaces, `virtual`, `override`, `abstract`, `sealed`.
- [ ] Properties, indexers, events, operators.
- [ ] Generic types and methods, constraints, type inference.
- [ ] Flow analysis: definite assignment, reachability, missing returns.
- [ ] Warnings.

## Phase 6: Lowering and code generation

- [ ] Deterministic names for overloads, namespaces and reserved words.
- [ ] Classes, static constructors, initializers, inheritance, interfaces.
- [ ] Properties, indexers, events, delegates, lambdas.
- [ ] Structs, boxing, `ref` and `out`.
- [ ] Numeric semantics.
- [ ] Exceptions, `using` statements, `foreach`, `switch`.
- [ ] ES5 and ES6 emitters.
- [ ] `--exports`, `--platform`, `--embed-std` and `--std-out`.

## Phase 7: Runtime and base class library

- [ ] Type information: `is`, `as`, `typeof`, casts.
- [ ] `Object`, `String`, `Char`, numeric types, `Math`, `Convert`, formatting.
- [ ] `Console` for each platform.
- [ ] Arrays, `List<T>`, `Dictionary<TKey, TValue>`, `HashSet<T>`, `Queue<T>`,
  `Stack<T>`.
- [ ] `StringBuilder`, `DateTime`, `TimeSpan`, `Random`, exceptions.
- [ ] Only the parts that a program uses are written.

## Phase 8: Advanced language features

- [ ] Iterators (`yield`).
- [ ] `async` and `await`, `Task`.
- [ ] LINQ: extension methods, query syntax, anonymous types.
- [ ] Nullable value types, tuples, deconstruction.
- [ ] Pattern matching of C# 7.3 (`is` and `switch` patterns), local functions.

## Phase 9: Minifier and source maps

- [ ] Whitespace removal and safe renaming of local names.
- [ ] Source Map v3, external and inline.

## Phase 10: JavaScript interoperability

- [ ] `[JSExport]` and `[JSImport]`.
- [ ] Bindings for the DOM and for Node.js modules.

## Phase 11: Quality, documentation, npm readiness

- [ ] End-to-end tests over `examples/`, on both targets.
- [ ] Comparison of the program output with that of the real .NET runtime.
- [ ] Documentation of the supported C# subset.
- [ ] `CHANGELOG.md` and version `0.1.0`.
- [ ] `npm pack` checked; publishing only on the owner's request.

## Phase 12: Limits assessment

- [ ] Review of the limits found during development, each one either solved or
  documented.
- [ ] Performance and bundle size on large programs.

## Phase 13: Final field tests

To be run on real environments. Add here whatever cannot be tested during
development.

- [ ] Transpiler on Node.js 0.10, the oldest supported version.
- [ ] Transpiler on Windows and macOS.
- [ ] Bundles on real browsers, including an ES5-only one, and on mobile devices.
- [ ] Bundles in Electron (`--platform mixed`).
- [ ] Installation from the npm registry.

---

## Design decisions

- **Same base as cpp2js**: the transpiler is written in ES5 with no
  dependencies, and the command line, the diagnostics and the test tools come
  from cpp2js, which has the same license.
- **Reference version C# 7.3** (owner's choice): the language of .NET Framework.
  Later syntax, such as records and switch expressions, is out of scope.
- **No `-I`** (owner's choice): C# has no `#include`, so the flag of cpp2js has no
  equivalent.
- **`-D` takes no value**: C# conditional symbols are only defined or not.
- **`--exports` applies to `[JSExport]`**: the attribute .NET already uses to
  expose methods to JavaScript. To be confirmed in Phase 1.
- **First runnable program before the full front end** (Phase 2): unlike cpp2js,
  a thin slice of every stage comes first, so the project can be tried early.
