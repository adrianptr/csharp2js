'use strict';

/**
 * A level of the search for a name: the content of a type or of a namespace,
 * with the `using` directives written there.
 *
 * @constructor
 * @param {?Scope} parent Enclosing level.
 * @param {(NamespaceSymbol|TypeSymbol)} container
 * @param {SourceFile} source File that contains the code.
 */
function Scope(parent, container, source) {
  this.parent = parent;
  this.container = container;
  this.source = source;
  /** Namespaces imported at this level. */
  this.usings = [];
}

/**
 * Searches a type or a namespace, from this level outwards.
 *
 * @param {string} name
 * @returns {Array.<Object>} The symbols found at the innermost level that
 *   has any. More than one means that the name is ambiguous.
 */
Scope.prototype.lookup = function (name) {
  var scope = this;
  var found;
  while (scope) {
    if (scope.container.members[name]) {
      return [scope.container.members[name]];
    }
    found = this._lookupUsings(scope.usings, name);
    if (found.length) {
      return found;
    }
    scope = scope.parent;
  }
  return [];
};

/** An imported namespace gives access to its types, not to its namespaces. */
Scope.prototype._lookupUsings = function (usings, name) {
  return usings.map(function (namespace) {
    return namespace.members[name];
  }).filter(function (symbol) {
    return symbol && symbol.kind === 'type';
  });
};

module.exports = Scope;
