'use strict';

/**
 * Symbols: the named entities of a program, from the sources or from the
 * base class library.
 */

/**
 * @constructor
 * @param {string} name Empty for the global namespace.
 * @param {?NamespaceSymbol} parent
 */
function NamespaceSymbol(name, parent) {
  this.kind = 'namespace';
  this.name = name;
  this.parent = parent;
  /** Namespaces and types, by name. */
  this.members = Object.create(null);
}

/**
 * Returns a nested namespace, creating it if needed.
 *
 * @param {string} name
 * @returns {?NamespaceSymbol} Null if a type has that name.
 */
NamespaceSymbol.prototype.openNamespace = function (name) {
  if (!this.members[name]) {
    this.members[name] = new NamespaceSymbol(name, this);
  }
  return this.members[name].kind === 'namespace' ? this.members[name] : null;
};

/**
 * @constructor
 * @param {string} name
 * @param {(NamespaceSymbol|TypeSymbol)} parent
 * @param {Object} [options]
 * @param {string} [options.keyword] C# keyword of a predefined type.
 * @param {string} [options.accessibility] `public` by default.
 * @param {boolean} [options.isStatic]
 * @param {boolean} [options.isLibrary] Whether it comes from the library.
 * @param {?Object} [options.location] Span of the name in the sources.
 */
function TypeSymbol(name, parent, options) {
  options = options || {};
  this.kind = 'type';
  this.name = name;
  this.parent = parent;
  this.keyword = options.keyword || null;
  this.accessibility = options.accessibility || 'public';
  this.isStatic = !!options.isStatic;
  this.isLibrary = !!options.isLibrary;
  this.location = options.location || null;
  /** Nested types, by name. */
  this.members = Object.create(null);
  /** Arrays of overloaded methods, by name. */
  this.methods = Object.create(null);
}

/**
 * @constructor
 * @param {string} name
 * @param {TypeSymbol} parent
 * @param {TypeSymbol} returnType
 * @param {Array.<ParameterSymbol>} parameters
 * @param {Object} [options] `accessibility`, `isStatic` and `location`, as
 *   for `TypeSymbol`.
 */
function MethodSymbol(name, parent, returnType, parameters, options) {
  options = options || {};
  this.kind = 'method';
  this.name = name;
  this.parent = parent;
  this.returnType = returnType;
  this.parameters = parameters;
  this.accessibility = options.accessibility || 'public';
  this.isStatic = !!options.isStatic;
  this.location = options.location || null;
}

/**
 * @constructor
 * @param {string} name
 * @param {TypeSymbol} type
 */
function ParameterSymbol(name, type) {
  this.kind = 'parameter';
  this.name = name;
  this.type = type;
}

/**
 * Returns the name of a symbol for diagnostics: `int`, `App.Program`,
 * `App.Program.Run(int, string)`.
 *
 * @param {Object} symbol
 * @returns {string}
 */
function describe(symbol) {
  var name;
  if (symbol.keyword) {
    return symbol.keyword;
  }
  name = symbol.parent && symbol.parent.name !== '' ?
    describe(symbol.parent) + '.' + symbol.name : symbol.name;
  if (symbol.kind === 'method') {
    name += '(' + symbol.parameters.map(function (parameter) {
      return describe(parameter.type);
    }).join(', ') + ')';
  }
  return name;
}

module.exports = {
  NamespaceSymbol: NamespaceSymbol,
  TypeSymbol: TypeSymbol,
  MethodSymbol: MethodSymbol,
  ParameterSymbol: ParameterSymbol,
  describe: describe
};
