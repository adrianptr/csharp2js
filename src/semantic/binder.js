'use strict';

/**
 * Binder: gives a meaning to the names and a type to the expressions of the
 * method bodies.
 *
 * The result is a bound tree of plain objects, made of what code generation
 * needs. Statements: `Block` {statements}, `Expression` {expression}.
 * Expressions, all with a `type`: `Literal` {value}, `Parameter` {symbol},
 * `Call` {method, receiver, arguments}, `Conversion` {conversion,
 * expression}. The receiver is null for a static method; `This` stands for
 * the current object.
 *
 * While an expression is examined, `Symbol` {symbol} stands for a type or a
 * namespace and `MethodGroup` {methods, receiver, viaType} for a method that
 * is not called yet. Neither has a type, and neither is ever part of the
 * result. A null expression means that an error has already been reported.
 */

var conversions = require('./conversions');
var names = require('./names');
var resolveOverload = require('./overload');
var describe = require('./symbols').describe;

/**
 * @constructor
 * @param {Object.<string, TypeSymbol>} types Predefined types.
 * @param {DiagnosticBag} diagnostics
 */
function Binder(types, diagnostics) {
  this._types = types;
  this._diagnostics = diagnostics;
  this._scope = null;
  this._method = null;
}

/**
 * Binds the body of a method.
 *
 * @param {{symbol: MethodSymbol, node: Object, scope: Scope}} method
 * @returns {{symbol: MethodSymbol, body: Object}}
 */
Binder.prototype.bindMethod = function (method) {
  var body;
  this._scope = method.scope;
  this._method = method.symbol;
  body = this._bindBlock(method.node.body);
  if (method.symbol.returnType.keyword !== 'void') {
    this._error('\'' + describe(method.symbol) + '\': not all code paths return a value',
      method.node.name);
  }
  return { symbol: method.symbol, body: body };
};

Binder.prototype._error = function (message, node) {
  this._diagnostics.error(message,
    { source: this._scope.source, start: node.start, end: node.end });
  return null;
};

// Statements

Binder.prototype._bindBlock = function (node) {
  var statements = [];
  node.statements.forEach(function (statement) {
    var expression;
    if (statement.kind === 'Block') {
      statements.push(this._bindBlock(statement));
    } else if (statement.kind === 'ExpressionStatement') {
      expression = this._bindExpression(statement.expression);
      if (expression) {
        statements.push({ kind: 'Expression', expression: expression, syntax: statement });
      }
    }
  }, this);
  return { kind: 'Block', statements: statements, syntax: node };
};

// Expressions

Binder.prototype._bindExpression = function (node) {
  switch (node.kind) {
  case 'Literal':
    return { kind: 'Literal', type: this._types[node.type], value: node.value, syntax: node };
  case 'Parenthesized':
    return this._bindValue(node.expression);
  case 'PredefinedType':
    return { kind: 'Symbol', symbol: this._types[node.value], syntax: node };
  case 'IdentifierName':
    return this._bindName(node);
  case 'MemberAccess':
    return this._bindMemberAccess(node);
  case 'Invocation':
    return this._bindInvocation(node);
  default:
    throw new TypeError('Unexpected expression: ' + node.kind);
  }
};

/** Binds an expression that must have a value. */
Binder.prototype._bindValue = function (node) {
  var expression = this._bindExpression(node);
  if (expression && expression.kind === 'Symbol') {
    return this._error('\'' + describe(expression.symbol) + '\' is a ' + expression.symbol.kind +
      ', not a value', node);
  }
  if (expression && expression.kind === 'MethodGroup') {
    return this._error('the method \'' + expression.methods[0].name +
      '\' must be called with parentheses', node);
  }
  return expression;
};

/** Searches parameters, then the members of each enclosing level. */
Binder.prototype._bindName = function (node) {
  var parameters = this._method.parameters;
  var scope = this._scope;
  var found;
  var i;
  for (i = 0; i < parameters.length; i++) {
    if (parameters[i].name === node.value) {
      return { kind: 'Parameter', type: parameters[i].type, symbol: parameters[i],
        syntax: node };
    }
  }
  while (scope && scope.container.kind === 'type') {
    if (scope.container.methods[node.value]) {
      return {
        kind: 'MethodGroup',
        methods: scope.container.methods[node.value],
        receiver: scope === this._scope && !this._method.isStatic ? this._createThis(node) : null,
        viaType: false,
        syntax: node
      };
    }
    if (scope.container.members[node.value]) {
      break;
    }
    scope = scope.parent;
  }
  found = this._scope.lookup(node.value);
  if (!found.length) {
    return this._error('the name \'' + node.value + '\' does not exist in the current context',
      node);
  }
  found = names.choose(found, node, this._scope, this._diagnostics);
  return found && { kind: 'Symbol', symbol: found, syntax: node };
};

Binder.prototype._createThis = function (node) {
  return { kind: 'This', type: this._method.parent, syntax: node };
};

Binder.prototype._bindMemberAccess = function (node) {
  var target = this._bindExpression(node.target);
  var name = node.name.value;
  var isType;
  var container;
  var symbol;
  if (!target) {
    return null;
  }
  if (target.kind === 'MethodGroup') {
    return this._bindValue(node.target);
  }
  isType = target.kind === 'Symbol';
  container = isType ? target.symbol : target.type;
  if (container === this._types['null']) {
    return this._error('null has no members', node.name);
  }
  if (container.kind === 'type' && container.methods[name]) {
    return {
      kind: 'MethodGroup',
      methods: container.methods[name],
      receiver: isType ? null : target,
      viaType: isType,
      syntax: node
    };
  }
  if (isType && (container.kind === 'namespace' || container.members[name])) {
    symbol = names.resolveMember(container, node.name, this._scope, this._diagnostics);
    return symbol && { kind: 'Symbol', symbol: symbol, syntax: node };
  }
  return this._error('\'' + describe(container) + '\' does not contain a definition for \'' +
    name + '\'' + (names.isLibrary(container) ? ', or it is not supported yet' : ''), node.name);
};

Binder.prototype._bindInvocation = function (node) {
  var target = this._bindExpression(node.target);
  // The arguments are bound even after an error, to report theirs too.
  var args = node.arguments.map(this._bindValue, this);
  var method;
  if (!target || args.indexOf(null) !== -1) {
    return null;
  }
  if (target.kind !== 'MethodGroup') {
    return this._error(target.kind === 'Symbol' ? '\'' + describe(target.symbol) + '\' is a ' +
      target.symbol.kind + ', not a method' : 'this expression is not a method', node.target);
  }
  method = this._chooseMethod(target, args, node);
  if (!method || !this._checkReceiver(method, target)) {
    return null;
  }
  return {
    kind: 'Call',
    type: method.returnType,
    method: method,
    receiver: method.isStatic ? null : target.receiver,
    arguments: args.map(function (arg, i) {
      return this._convert(arg, method.parameters[i].type);
    }, this),
    syntax: node
  };
};

Binder.prototype._chooseMethod = function (group, args, node) {
  var nameNode = group.syntax.kind === 'MemberAccess' ? group.syntax.name : group.syntax;
  var accessible = group.methods.filter(function (method) {
    return names.isAccessible(method, this._scope);
  }, this);
  var result;
  if (!accessible.length) {
    return this._error('\'' + describe(group.methods[0]) +
      '\' is inaccessible due to its protection level', nameNode);
  }
  result = resolveOverload(accessible, args);
  if (result.method) {
    return result.method;
  }
  if (result.applicable.length) {
    return this._error('the call is ambiguous between \'' + describe(result.applicable[0]) +
      '\' and \'' + describe(result.applicable[1]) + '\'', nameNode);
  }
  return this._reportMismatch(accessible, args, node, nameNode);
};

/** Explains why no overload accepts the arguments. */
Binder.prototype._reportMismatch = function (methods, args, node, nameNode) {
  var sameCount = methods.filter(function (method) {
    return method.parameters.length === args.length;
  });
  var i;
  var type;
  if (!sameCount.length) {
    return this._error('no overload of \'' + methods[0].name + '\' takes ' + args.length +
      (args.length === 1 ? ' argument' : ' arguments'), nameNode);
  }
  if (sameCount.length > 1) {
    return this._error('no overload of \'' + methods[0].name + '\' accepts (' +
      args.map(function (arg) { return describe(arg.type); }).join(', ') + ')', nameNode);
  }
  for (i = 0; i < args.length; i++) {
    type = sameCount[0].parameters[i].type;
    if (conversions.classify(args[i], type) === null) {
      this._error('argument ' + (i + 1) + ': cannot convert from \'' + describe(args[i].type) +
        '\' to \'' + describe(type) + '\'', node.arguments[i]);
    }
  }
  return null;
};

/** Checks that instance methods have an object and static ones do not. */
Binder.prototype._checkReceiver = function (method, group) {
  if (!method.isStatic && !group.receiver) {
    this._error('an object is required to call the instance method \'' + describe(method) + '\'',
      group.syntax);
    return false;
  }
  if (method.isStatic && group.receiver && group.receiver.kind !== 'This') {
    this._error('the static method \'' + describe(method) +
      '\' must be called on its type, not on an object', group.syntax);
    return false;
  }
  return true;
};

Binder.prototype._convert = function (expression, type) {
  var conversion = conversions.classify(expression, type);
  return conversion === 'identity' ? expression :
    { kind: 'Conversion', type: type, conversion: conversion, expression: expression,
      syntax: expression.syntax };
};

module.exports = Binder;
