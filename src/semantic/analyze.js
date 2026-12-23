'use strict';

/**
 * Semantic analysis of a whole program.
 */

var Binder = require('./binder');
var Declarations = require('./declarations');
var createLibrary = require('./library').createLibrary;

/** Tells whether a method can be the entry point of the program. */
function isEntryPoint(method) {
  return method.name === 'Main' && method.isStatic && method.parameters.length === 0 &&
    (method.returnType.keyword === 'void' || method.returnType.keyword === 'int');
}

function findEntryPoint(methods, diagnostics) {
  var candidates = methods.map(function (method) {
    return method.symbol;
  }).filter(isEntryPoint);
  if (!candidates.length) {
    diagnostics.error('the program has no static \'Main\' method to start from');
    return null;
  }
  candidates.slice(1).forEach(function (method) {
    diagnostics.error('the program has more than one \'Main\' method', method.location)
      .addNote('the first one is here', candidates[0].location);
  });
  return candidates[0];
}

/**
 * Analyzes a program without syntax errors.
 *
 * @param {Array.<{source: SourceFile, ast: Object}>} units Files.
 * @param {DiagnosticBag} diagnostics
 * @returns {?{methods: Array.<{symbol: MethodSymbol, body: Object}>,
 *   entryPoint: MethodSymbol}} Null if there are errors.
 */
function analyze(units, diagnostics) {
  var library = createLibrary();
  var methods = new Declarations(library, diagnostics).declare(units);
  var binder = new Binder(library.types, diagnostics);
  var bound = methods.filter(function (method) {
    return method.node.body;
  }).map(function (method) {
    return binder.bindMethod(method);
  });
  // After other errors, a missing or repeated `Main` may be just a consequence.
  var entryPoint = diagnostics.hasErrors() ? null : findEntryPoint(methods, diagnostics);
  return diagnostics.hasErrors() ? null : { methods: bound, entryPoint: entryPoint };
}

module.exports = analyze;
