'use strict';

/**
 * Nodes of the abstract syntax tree. Every node is a plain object with its
 * `kind`, the offsets `start` and `end` (exclusive) and the fields listed
 * here, which hold a node, an array of nodes, or a plain value.
 */
var NODE_FIELDS = {
  // Declarations
  CompilationUnit: ['usings', 'members'],
  UsingDirective: ['name'],
  NamespaceDeclaration: ['name', 'usings', 'members'],
  ClassDeclaration: ['modifiers', 'name', 'members'],
  MethodDeclaration: ['modifiers', 'returnType', 'name', 'parameters', 'body'],
  Parameter: ['type', 'name'],

  // Names and types. `name` is an Identifier, which keeps its own position.
  Identifier: ['value'],
  IdentifierName: ['value'],
  QualifiedName: ['left', 'name'],
  PredefinedType: ['value'],

  // Statements
  Block: ['statements'],
  EmptyStatement: [],
  ExpressionStatement: ['expression'],

  // Expressions
  Literal: ['type', 'value'],
  MemberAccess: ['target', 'name'],
  Invocation: ['target', 'arguments'],
  Parenthesized: ['expression']
};

/**
 * Creates a node.
 *
 * @param {string} kind Key of NODE_FIELDS.
 * @param {number} start
 * @param {number} end
 * @param {Object} [fields] Value of every field of the kind.
 * @returns {Object}
 * @throws {TypeError} If the kind is unknown or a field is missing.
 */
function createNode(kind, start, end, fields) {
  var node = { kind: kind, start: start, end: end };
  if (!NODE_FIELDS.hasOwnProperty(kind)) {
    throw new TypeError('Unknown node kind: ' + kind);
  }
  NODE_FIELDS[kind].forEach(function (name) {
    if (!fields || fields[name] === undefined) {
      throw new TypeError('Missing field ' + name + ' of ' + kind);
    }
    node[name] = fields[name];
  });
  return node;
}

module.exports = {
  NODE_FIELDS: NODE_FIELDS,
  createNode: createNode
};
