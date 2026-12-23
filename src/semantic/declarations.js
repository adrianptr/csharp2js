'use strict';

/**
 * Declaration pass: creates the symbols of every file before any method body
 * is examined, because in C# the order of declarations does not matter.
 */

var symbols = require('./symbols');
var names = require('./names');
var Scope = require('./scope');

var TypeSymbol = symbols.TypeSymbol;
var MethodSymbol = symbols.MethodSymbol;
var ParameterSymbol = symbols.ParameterSymbol;
var describe = symbols.describe;

var ACCESS_MODIFIERS = ['public', 'protected', 'internal', 'private'];

/** Access modifiers that can be written together. */
var ACCESS_PAIRS = { 'internal protected': true, 'private protected': true };

/** Modifiers accepted by each declaration; `later` ones are not supported yet. */
var ALLOWED_MODIFIERS = {
  'class': { now: ['static', 'sealed'], later: ['abstract', 'new', 'unsafe'] },
  'method': { now: ['static'],
    later: ['abstract', 'extern', 'new', 'override', 'sealed', 'unsafe', 'virtual'] }
};

/**
 * @constructor
 * @param {{globalNamespace: NamespaceSymbol, types: Object}} library Output
 *   of `createLibrary`; the symbols of the program are added to it.
 * @param {DiagnosticBag} diagnostics
 */
function Declarations(library, diagnostics) {
  this._library = library;
  this._diagnostics = diagnostics;
  this._pendingUsings = [];
  this._pendingMethods = [];
}

/**
 * Declares the content of all the files.
 *
 * @param {Array.<{source: SourceFile, ast: Object}>} units
 * @returns {Array.<{symbol: MethodSymbol, node: Object, scope: Scope}>} The
 *   methods of the program, in source order.
 */
Declarations.prototype.declare = function (units) {
  units.forEach(function (unit) {
    this._declareBody(unit.ast,
      new Scope(null, this._library.globalNamespace, unit.source));
  }, this);
  this._pendingUsings.forEach(this._resolveUsings, this);
  return this._pendingMethods.map(this._declareMethod, this);
};

Declarations.prototype._error = function (message, scope, node) {
  return this._diagnostics.error(message,
    { source: scope.source, start: node.start, end: node.end });
};

Declarations.prototype._reportDuplicate = function (message, scope, node, previous) {
  var diag = this._error(message, scope, node);
  if (previous.location) {
    diag.addNote('previous declaration is here', previous.location);
  }
};

/** Declares the content of a file or of a namespace. */
Declarations.prototype._declareBody = function (node, scope) {
  this._pendingUsings.push({ node: node, scope: scope });
  node.members.forEach(function (member) {
    if (member.kind === 'NamespaceDeclaration') {
      this._declareNamespace(member, member.name, scope);
    } else {
      this._declareClass(member, scope);
    }
  }, this);
};

Declarations.prototype._declareNamespace = function (node, name, scope) {
  var inner = this._openNamespace(name, scope);
  if (inner) {
    this._declareBody(node, inner);
  }
};

/** Opens each part of `A.B.C`, and returns the scope of the last one. */
Declarations.prototype._openNamespace = function (name, scope) {
  var parent = name.kind === 'QualifiedName' ? this._openNamespace(name.left, scope) : scope;
  var identifier = name.kind === 'QualifiedName' ? name.name : name;
  var namespace;
  if (!parent) {
    return null;
  }
  namespace = parent.container.openNamespace(identifier.value);
  if (!namespace) {
    this._reportDuplicate('\'' + identifier.value + '\' is already declared as a type',
      scope, identifier, parent.container.members[identifier.value]);
    return null;
  }
  return new Scope(parent, namespace, scope.source);
};

/** Imports the namespaces once all of them are known. */
Declarations.prototype._resolveUsings = function (pending) {
  var scope = pending.scope;
  var usings = [];
  // The directives of a level do not see each other: `scope.usings` is still
  // empty while they are resolved.
  pending.node.usings.forEach(function (directive) {
    var symbol = names.resolve(directive.name, scope, this._diagnostics);
    if (!symbol) {
      return;
    }
    if (symbol.kind === 'type') {
      this._error('\'' + describe(symbol) + '\' is a type; a using directive needs a namespace',
        scope, directive.name);
    } else if (usings.indexOf(symbol) !== -1) {
      this._diagnostics.warning('the namespace \'' + describe(symbol) +
        '\' is already imported here',
        { source: scope.source, start: directive.name.start, end: directive.name.end });
    } else {
      usings.push(symbol);
    }
  }, this);
  scope.usings = usings;
};

/**
 * Checks the modifiers of a declaration.
 *
 * @param {Object} node
 * @param {string} what Key of ALLOWED_MODIFIERS.
 * @param {string} defaultAccess
 * @param {Scope} scope
 * @returns {string} The accessibility.
 */
Declarations.prototype._checkModifiers = function (node, what, defaultAccess, scope) {
  var allowed = ALLOWED_MODIFIERS[what];
  var access = [];
  node.modifiers.forEach(function (modifier) {
    if (ACCESS_MODIFIERS.indexOf(modifier) !== -1) {
      access.push(modifier);
    } else if (allowed.later.indexOf(modifier) !== -1) {
      this._error('the modifier \'' + modifier + '\' is not supported yet', scope, node.name);
    } else if (allowed.now.indexOf(modifier) === -1) {
      this._error('the modifier \'' + modifier + '\' is not valid for a ' + what, scope,
        node.name);
    }
  }, this);
  access = access.sort().join(' ');
  if (access.indexOf(' ') !== -1 && !ACCESS_PAIRS[access]) {
    this._error('conflicting access modifiers on \'' + node.name.value + '\'', scope, node.name);
  }
  return access || defaultAccess;
};

Declarations.prototype._declareClass = function (node, scope) {
  var container = scope.container;
  var isNested = container.kind === 'type';
  var name = node.name.value;
  var access = this._checkModifiers(node, 'class', isNested ? 'private' : 'internal', scope);
  var previous = container.members[name];
  var type = new TypeSymbol(name, container, {
    accessibility: access,
    isStatic: node.modifiers.indexOf('static') !== -1,
    location: { source: scope.source, start: node.name.start, end: node.name.end }
  });
  if (!isNested && /private|protected/.test(access)) {
    this._error('only nested classes can be private or protected', scope, node.name);
  }
  if (isNested && name === container.name) {
    this._error('a member cannot have the name of its class', scope, node.name);
  }
  // A class of the program hides a class of the library with the same name.
  if (previous && !previous.isLibrary) {
    this._reportDuplicate('\'' + describe(type) + '\' is already declared', scope, node.name,
      previous);
  } else {
    container.members[name] = type;
  }
  this._declareMembers(node, new Scope(scope, type, scope.source));
};

Declarations.prototype._declareMembers = function (node, scope) {
  node.members.forEach(function (member) {
    if (member.kind === 'ClassDeclaration') {
      this._declareClass(member, scope);
    } else {
      this._pendingMethods.push({ node: member, scope: scope });
    }
  }, this);
};

/** Declares a method; the types of its signature are known by now. */
Declarations.prototype._declareMethod = function (pending) {
  var node = pending.node;
  var scope = pending.scope;
  var type = scope.container;
  var name = node.name.value;
  var method = new MethodSymbol(name, type, this._resolveType(node.returnType, scope),
    this._declareParameters(node, scope), {
      accessibility: this._checkModifiers(node, 'method', 'private', scope),
      isStatic: node.modifiers.indexOf('static') !== -1,
      location: { source: scope.source, start: node.name.start, end: node.name.end }
    });
  var overloads = type.methods[name] || [];
  var signature = describe(method);
  var duplicates = overloads.filter(function (other) {
    return describe(other) === signature;
  });
  if (name === type.name) {
    this._error('a member cannot have the name of its class', scope, node.name);
  } else if (type.members[name]) {
    this._reportDuplicate('\'' + describe(type) + '.' + name + '\' is already declared', scope,
      node.name, type.members[name]);
  } else if (duplicates.length) {
    this._reportDuplicate('\'' + signature + '\' is already declared', scope, node.name,
      duplicates[0]);
  }
  if (type.isStatic && !method.isStatic) {
    this._error('\'' + signature + '\': a static class cannot have instance members', scope,
      node.name);
  }
  if (!node.body) {
    this._error('\'' + signature + '\' must have a body', scope, node.name);
  }
  type.methods[name] = overloads.concat(method);
  return { symbol: method, node: node, scope: scope };
};

Declarations.prototype._declareParameters = function (node, scope) {
  var seen = Object.create(null);
  return node.parameters.map(function (parameter) {
    var name = parameter.name.value;
    if (seen[name]) {
      this._error('duplicate parameter \'' + name + '\'', scope, parameter.name);
    }
    seen[name] = true;
    return new ParameterSymbol(name, this._resolveType(parameter.type, scope));
  }, this);
};

/** Resolves the type of a signature; after an error, `object` stands for it. */
Declarations.prototype._resolveType = function (node, scope) {
  var symbol;
  if (node.kind === 'PredefinedType') {
    return this._library.types[node.value];
  }
  symbol = names.resolve(node, scope, this._diagnostics);
  if (symbol && symbol.kind === 'namespace') {
    this._error('\'' + describe(symbol) + '\' is a namespace, but a type is needed here', scope,
      node);
  } else if (symbol && symbol.isStatic) {
    this._error('the static class \'' + describe(symbol) + '\' cannot be used as a type here',
      scope, node);
  } else if (symbol) {
    return symbol;
  }
  return this._library.types.object;
};

module.exports = Declarations;
