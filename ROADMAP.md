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
| 1  | Scope definition                          | Done        |
| 2  | First runnable program                    | In progress |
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
- [x] GPL-3.0 `LICENSE`.
- [x] `README.md` and `ROADMAP.md`.
- [x] `package.json` with the foundations for npm: `bin`, `files`, `engines`,
  tests run before publishing.
- [x] Runnable command line with every flag, `--help` and `--version`.
- [x] Loading of the input files.
- [x] Diagnostics, source positions, test runner, fixtures and ES5 check.

## Phase 1: Scope definition

The results are in [Design decisions](#design-decisions).

- [x] Reference version: C# 7.3.
- [x] Subset supported first.
- [x] Meaning of `-D` and `--exports`.
- [x] Numeric semantics: `int` overflow, `checked`, `long`, `decimal`.
- [x] Runtime errors: null references, array bounds, casts.
- [x] `string` and `char` representation.
- [x] `struct` copy semantics.
- [x] Private and protected members in the output.
- [x] Base classes of .NET to provide first.

## Phase 2: First runnable program

A thin slice of the whole pipeline, so that real programs run as soon as
possible. Later phases widen each stage.

- [x] 2.1 Lexer and parser for a class with a static `Main` and method calls.
- [x] 2.2 Minimal binding, with errors for unknown names.
- [ ] 2.3 ES5 output and bundle that calls `Main`; `examples/hello` runs in
  Node.js and in a browser.
- [ ] 2.4 Local variables, `int`, `string`, `bool`, operators, `if`, loops,
  static methods, `Main(string[] args)`.
- [ ] 2.5 `--verbose` prints the phases and the files written.

## Phase 3: Lexer and preprocessing directives

- [ ] Every token of C# 7.3, including verbatim and interpolated strings, digit
  separators and binary literals.
- [ ] Identifiers: Unicode classes and `\u` escapes.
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
- [ ] Private and protected members under obfuscated names.
- [ ] Exceptions, including native JavaScript errors in `catch`, `using` statements, `foreach`, `switch`.
- [ ] ES5 and ES6 emitters.
- [ ] `--exports`, `--platform`, `--embed-std` and `--std-out`.

## Phase 7: Runtime and base class library

- [ ] Type information: `is`, `as`, `typeof`.
- [ ] Exact `long`, `ulong` and `decimal`.
- [ ] `Object`, `String`, `Char`, numeric types, `Math`, `Convert`, formatting.
- [ ] `Console` for each platform.
- [ ] Arrays, `List<T>`, `Dictionary<TKey, TValue>`, `HashSet<T>`, `Queue<T>`,
  `Stack<T>`.
- [ ] Exceptions.
- [ ] `StringBuilder`, `DateTime`, `TimeSpan`, `Random`, `Stopwatch`.
- [ ] `Regex`, `Path`, `File`, `HttpClient`, where the platform allows them.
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

"Owner" marks the choices of the project owner; "default" marks those taken by
the developer, which the owner can still change.

- **Implementation** (owner): the transpiler is written in ES5 and has no
  dependencies.
- **Reference version C# 7.3** (owner): the language of .NET Framework. Later
  syntax, such as records and switch expressions, is out of scope.
- **Integers as in C#** (owner): 32-bit overflow, integer division, narrowing
  conversions and `checked` give the results of .NET.
- **`long`, `ulong` and `decimal` are exact** (owner): JavaScript ES5 has no such
  types, so the runtime emulates them. Only programs that use them pay the cost.
- **Translation only, no added checks** (owner): the output has no tests for null
  references, array bounds or casts. Consequences to document for users:
  - using a null reference raises the `TypeError` of JavaScript;
  - reading outside an array gives `undefined`, and writing extends the array;
  - an invalid cast `(T)value` goes unnoticed; `is` and `as` still test the type;
  - dividing an `int` by zero gives 0.
- **Exceptions** (default): `throw` and `catch` work as written. `catch` without a
  type and `catch (Exception)` also catch native JavaScript errors.
- **Private and protected members** (owner): non-enumerable properties with
  obfuscated names generated at every build.
- **`--exports` applies to `[JSExport]` methods** (owner): the attribute .NET
  already uses to expose methods to JavaScript.
- **`-D` takes no value**: C# conditional symbols are only defined or not.
- **Strings** (default): a `string` is a JavaScript string, UTF-16 in both
  languages. A `char` is a number at run time; its static type tells it apart.
- **Structs** (default): copied by value on assignment, argument passing and
  return, as the language requires; copies known to be useless are skipped.
- **First subset** (owner): classes, interfaces, inheritance and properties,
  then generics, delegates and lambdas.
- **Order of the base classes** (left to the developer by the owner):
  1. `Console`, `String`, `Math` and the numeric types;
  2. exceptions, arrays, `List<T>`, `Dictionary<TKey, TValue>` and the other
     collections;
  3. `StringBuilder`, formatting, `Convert`;
  4. `DateTime`, `TimeSpan`, `Random`, `Stopwatch`;
  5. `Task` and LINQ, with the language features that need them (Phase 8);
  6. `Regex`, `Path`, `File` and `HttpClient`, where the platform allows them.
- **First runnable program before the full front end** (Phase 2): a thin slice of
  every stage comes first, so the project can be tried early.
