# csharp2js

**csharp2js** is a command-line transpiler that turns C# source code into a
single, self-contained JavaScript bundle targeting **ES5** or **ES6**.

> **Status: early development.** The syntax and the types of simple programs are
> checked (`--check`), but no JavaScript is generated yet. See [`ROADMAP.md`](ROADMAP.md) for the
> progress and the planned work.

## Goals

- **Real C# 7.3 front end**: syntax, types and accessibility are checked before any
  code is generated, with clear, compiler-style diagnostics.
- **Readable output by default**, with a flag for minified output.
- **Two targets**: ES5 (maximum compatibility) or ES6.
- **Optional source maps** to debug against the original C# files.
- **Single bundle, zero dependencies**: no .NET SDK, webpack, Babel or other
  external tool is needed, neither by the transpiler nor by its output.
- **Faithful translation, no hidden checks**: integers behave as in C#, but no
  runtime checks are added. Mistakes such as using a null reference surface as
  ordinary JavaScript behaviour.
- **Runs anywhere**: the transpiler itself is written in JavaScript ES5.

## Installation

csharp2js needs only Node.js 0.10 or later and has no dependencies. It is not
published on npm yet; install it from a clone of the repository:

```sh
git clone https://github.com/adrianptr/csharp2js.git
cd csharp2js
npm install -g .
csharp2js --help
```

## Usage

These are the intended uses; until code generation is implemented, those that
write a bundle end with an error saying so.

```sh
# Browser bundle (ES5, readable) plus the separate standard library dist/stdlib.js
csharp2js Program.cs Shape.cs -o dist/app.js

# Node.js bundle, ES6, minified, with an external source map
csharp2js Program.cs --platform node --target es6 --minify --source-map -o dist/app.js

# Only check syntax and types
csharp2js Program.cs --check
```

| Option | Description |
| ------ | ----------- |
| `-o, --output <file>` | Output file (default: standard output) |
| `--target <es5\|es6>` | Output language level (default: `es5`) |
| `--platform <browser\|node\|mixed>` | Execution context (default: `browser`) |
| `--exports <exports\|global\|both>` | Where `[JSExport]` methods are exported |
| `--minify` | Minified output instead of readable code |
| `--source-map [external\|inline]` | Generate a source map |
| `--embed-std` | Put the standard library inside the bundle |
| `--std-out <file>` | Path of the separate standard library file (default: `stdlib.js` next to the bundle) |
| `-D <name>`, `-U <name>` | Define or undefine a conditional symbol (`#if`); as in C#, symbols have no value |
| `--check` | Check syntax and types without generating output |
| `-Werror`, `-w` | Warnings as errors / no warnings |
| `--error-limit <n>` | Stop after `n` errors, `0` for no limit (default 20) |
| `--quiet`, `--verbose` | Output verbosity |
| `-h, --help`, `-v, --version` | Help and version |

When the bundle goes to standard output (no `-o`), the standard library needs
`--std-out <file>` or `--embed-std`, and a source map must be `inline`.

## Development

```sh
npm test                    # every test
node test/run.js cli/       # only the tests whose name contains "cli/"
```

Read [`AGENTS.md`](AGENTS.md) for the rules of the repository and
[`ROADMAP.md`](ROADMAP.md) for the plan and the design decisions.

## License

csharp2js is free software, released under the
[GNU General Public License v3.0](LICENSE).
