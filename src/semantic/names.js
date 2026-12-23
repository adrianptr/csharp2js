'use strict';

/**
 * Resolution of the names of types and namespaces, and accessibility rules.
 */

var describe = require('./symbols').describe;

/**
 * Tells whether a member can be used by the code of a scope. Everything
 * belongs to one assembly, so only `private` and `protected` restrict access.
 *
 * @param {(TypeSymbol|MethodSymbol)} symbol
 * @param {Scope} scope
 * @returns {boolean}
 */
function isAccessible(symbol, scope) {
  if (!/private|protected/.test(symbol.accessibility) ||
      symbol.accessibility === 'internal protected') {
    return true;
  }
  while (scope) {
    if (scope.container === symbol.parent) {
      return true;
    }
    scope = scope.parent;
  }
  return false;
}

function report(message, node, scope, diagnostics) {
  diagnostics.error(message, { source: scope.source, start: node.start, end: node.end });
  return null;
}

/**
 * Chooses between the results of `Scope.lookup`, reporting an ambiguity.
 *
 * @param {Array.<Object>} found At least one symbol.
 * @param {Object} node Name, for the position of the error.
 * @param {Scope} scope
 * @param {DiagnosticBag} diagnostics
 * @returns {?Object} The symbol, or null after an error.
 */
function choose(found, node, scope, diagnostics) {
  if (found.length > 1) {
    return report('\'' + node.value + '\' is ambiguous between \'' + describe(found[0]) +
      '\' and \'' + describe(found[1]) + '\'', node, scope, diagnostics);
  }
  return found[0];
}

/**
 * Finds a type or a namespace inside another one.
 *
 * @param {(NamespaceSymbol|TypeSymbol)} container
 * @param {Object} identifier Identifier node.
 * @param {Scope} scope
 * @param {DiagnosticBag} diagnostics
 * @returns {?Object} The symbol, or null after an error.
 */
function resolveMember(container, identifier, scope, diagnostics) {
  var symbol = container.members[identifier.value];
  if (!symbol) {
    return report('\'' + identifier.value + '\' does not exist in the ' + container.kind +
      ' \'' + describe(container) + '\'' + (isLibrary(container) ? ' or is not supported yet' : ''),
    identifier, scope, diagnostics);
  }
  if (symbol.kind === 'type' && !isAccessible(symbol, scope)) {
    return report('\'' + describe(symbol) + '\' is inaccessible due to its protection level',
      identifier, scope, diagnostics);
  }
  return symbol;
}

/** Tells whether a missing member could be a part of .NET still to add. */
function isLibrary(container) {
  return container.kind === 'type' ? container.isLibrary : /^System\b/.test(describe(container));
}

/**
 * Resolves the name of a type or of a namespace.
 *
 * @param {Object} node IdentifierName or QualifiedName node.
 * @param {Scope} scope
 * @param {DiagnosticBag} diagnostics
 * @returns {?Object} The symbol, or null after an error.
 */
function resolve(node, scope, diagnostics) {
  var container;
  var found;
  if (node.kind === 'QualifiedName') {
    container = resolve(node.left, scope, diagnostics);
    return container && resolveMember(container, node.name, scope, diagnostics);
  }
  found = scope.lookup(node.value);
  if (!found.length) {
    return report('the type or namespace \'' + node.value + '\' could not be found', node, scope,
      diagnostics);
  }
  return choose(found, node, scope, diagnostics);
}

module.exports = {
  isAccessible: isAccessible,
  isLibrary: isLibrary,
  choose: choose,
  resolve: resolve,
  resolveMember: resolveMember
};
