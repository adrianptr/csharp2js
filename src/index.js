'use strict';

/**
 * Programmatic API of csharp2js.
 *
 * Pipeline status: inputs are loaded, parsed and checked; code generation is
 * not implemented yet, so a build without other errors ends with an error
 * saying so. The signature and the result shape are the ones
 * the phases will fill in (see ROADMAP.md).
 */

var fs = require('fs');
var path = require('path');
var SourceFile = require('./source/source-file');
var DiagnosticBag = require('./diagnostics/diagnostic-bag');
var Lexer = require('./lexer/lexer');
var Parser = require('./parser/parser');
var analyze = require('./semantic/analyze');

/**
 * Reads a file as UTF-8 text (default `readFile` of `compile`), without the
 * byte order mark that .NET tools often write.
 *
 * @param {string} file
 * @returns {string}
 */
function readFileUtf8(file) {
  return fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
}

/**
 * Describes a file system error for a diagnostic.
 *
 * @param {Error} err
 * @returns {string}
 */
function describeIoError(err) {
  return err.code === 'ENOENT' ? 'no such file or directory' : String(err.message);
}

/**
 * Removes the files given more than once: compiling one twice would declare
 * its types twice.
 *
 * @param {Array.<string>} files
 * @returns {Array.<string>}
 */
function removeDuplicates(files) {
  var seen = Object.create(null);
  return files.filter(function (file) {
    var key = path.resolve(file);
    if (seen[key]) {
      return false;
    }
    seen[key] = true;
    return true;
  });
}

/**
 * Reads every input file.
 *
 * @param {Object} options See `compile`.
 * @param {DiagnosticBag} diagnostics
 * @param {Array.<SourceFile>} sources Accumulator of the loaded files.
 * @returns {void}
 */
function loadSources(options, diagnostics, sources) {
  var readFile = options.readFile || readFileUtf8;
  var inputs = removeDuplicates(options.inputs);
  var i;
  for (i = 0; i < inputs.length; i++) {
    try {
      sources.push(new SourceFile(inputs[i], readFile(inputs[i])));
    } catch (err) {
      diagnostics.error('cannot read \'' + inputs[i] + '\': ' + describeIoError(err));
    }
  }
}

/**
 * Compiles a C# program made of one or more source files.
 *
 * @param {Object} options Options in the shape produced by the CLI parser
 *   (`src/cli/parse-args.js`): `inputs`, `target`, `platform`,
 *   `check`, `warningsAsErrors`, `ignoreWarnings`, ...
 * @param {function(string): string} [options.readFile] Reads a file;
 *   defaults to `fs.readFileSync` in UTF-8. Lets callers and tests supply
 *   sources without touching the disk.
 * @returns {{success: boolean, diagnostics: DiagnosticBag,
 *   sources: Array.<SourceFile>,
 *   units: Array.<{source: SourceFile, ast: Object}>,
 *   files: Array.<{path: ?string, contents: string}>}}
 *   `units` holds the syntax tree of each file.
 *   `files` lists the outputs to write (none with `check`); a null path
 *   means standard output.
 */
function compile(options) {
  var diagnostics = new DiagnosticBag({
    warningsAsErrors: options.warningsAsErrors,
    ignoreWarnings: options.ignoreWarnings,
    errorLimit: typeof options.errorLimit === 'number' ? options.errorLimit : 0
  });
  var sources = [];
  var units = [];

  try {
    loadSources(options, diagnostics, sources);
    sources.forEach(function (source) {
      var tokens = new Lexer(source, diagnostics).tokenize();
      units.push({
        source: source,
        ast: new Parser(source, tokens, diagnostics).parseCompilationUnit()
      });
    });
    // The meaning of a program with syntax errors cannot be judged.
    if (!diagnostics.hasErrors() && analyze(units, diagnostics) && !options.check) {
      diagnostics.error('code generation is not implemented yet');
    }
  } catch (err) {
    // The error limit stops the compilation; the fatal error is recorded.
    if (!(err instanceof DiagnosticBag.ErrorLimitReached)) {
      throw err;
    }
  }

  return {
    success: !diagnostics.hasErrors(),
    diagnostics: diagnostics,
    sources: sources,
    units: units,
    files: []
  };
}

module.exports = {
  compile: compile
};
