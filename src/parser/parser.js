'use strict';

/**
 * Recursive descent parser: turns the tokens of a file into a syntax tree.
 *
 * Phase 2 covers `using` directives, namespaces, classes, methods, and
 * statements made of method calls. The other constructs are skipped and
 * reported as not supported yet.
 */

var createNode = require('../ast/nodes').createNode;
var TokenKind = require('../lexer/token').TokenKind;

function toSet(words) {
  var set = Object.create(null);
  words.split(' ').forEach(function (word) {
    set[word] = true;
  });
  return set;
}

var MODIFIERS = toSet('abstract extern internal new override private protected public ' +
  'readonly sealed static unsafe virtual volatile');

var PREDEFINED_TYPES = toSet('bool byte char decimal double float int long object sbyte ' +
  'short string uint ulong ushort');

var TYPE_KEYWORDS = toSet('class struct interface enum delegate');

/** Keywords that continue the statement closed by the previous brace. */
var CONTINUATIONS = toSet('else catch finally');

/**
 * @constructor
 * @param {SourceFile} source
 * @param {Array.<Token>} tokens Output of the lexer.
 * @param {DiagnosticBag} diagnostics Receives the syntax errors.
 */
function Parser(source, tokens, diagnostics) {
  this._source = source;
  this._tokens = tokens;
  this._diagnostics = diagnostics;
  this._index = 0;
  this._token = tokens[0];
  this._lastEnd = 0;
  // Token of the last error: only the first error of each token is useful.
  this._errorIndex = -1;
}

/**
 * Parses the whole file. A tree is returned even after syntax errors.
 *
 * @returns {Object} CompilationUnit node.
 */
Parser.prototype.parseCompilationUnit = function () {
  var body = this._parseNamespaceBody(false);
  return createNode('CompilationUnit', 0, this._source.text.length, body);
};

// Token helpers

Parser.prototype._advance = function () {
  var token = this._token;
  this._lastEnd = token.end;
  if (token.kind !== TokenKind.END) {
    this._index++;
    this._token = this._tokens[this._index];
  }
  return token;
};

/** Tells whether the current token is the given keyword or punctuator. */
Parser.prototype._is = function (text) {
  return this._token.text === text && (this._token.kind === TokenKind.KEYWORD ||
    this._token.kind === TokenKind.PUNCTUATOR);
};

Parser.prototype._isKeywordOf = function (set) {
  return this._token.kind === TokenKind.KEYWORD && set[this._token.text] === true;
};

Parser.prototype._isEnd = function () {
  return this._token.kind === TokenKind.END;
};

Parser.prototype._accept = function (text) {
  if (this._is(text)) {
    this._advance();
    return true;
  }
  return false;
};

Parser.prototype._error = function (message, start, end) {
  if (this._errorIndex === this._index) {
    return;
  }
  this._errorIndex = this._index;
  this._diagnostics.error(message, { source: this._source, start: start, end: end });
};

Parser.prototype._errorHere = function (message) {
  this._error(message, this._token.start, this._token.end);
};

/**
 * Consumes a punctuator. A missing one is reported right after the previous
 * token, where it should be written.
 *
 * @param {string} text
 * @returns {boolean} Whether it was present.
 */
Parser.prototype._expect = function (text) {
  if (this._accept(text)) {
    return true;
  }
  this._error('\'' + text + '\' expected', this._lastEnd, this._lastEnd);
  return false;
};

/** Parses an identifier; a missing one gets an empty name. */
Parser.prototype._parseIdentifier = function () {
  var token = this._token;
  if (token.kind === TokenKind.IDENTIFIER) {
    this._advance();
    return createNode('Identifier', token.start, token.end, { value: token.value });
  }
  this._errorHere(token.kind === TokenKind.KEYWORD ?
    'identifier expected; \'' + token.text + '\' is a keyword' : 'identifier expected');
  return createNode('Identifier', token.start, token.start, { value: '' });
};

/**
 * Skips a member or a statement: up to its `;` or its closing brace, or up
 * to the brace that closes the enclosing block, which is not consumed.
 */
Parser.prototype._skipConstruct = function () {
  var depth = 0;
  while (!this._isEnd()) {
    if (this._is('{')) {
      depth++;
    } else if (this._is('}')) {
      if (depth === 0) {
        return;
      }
      depth--;
      if (depth === 0) {
        this._advance();
        if (!this._isKeywordOf(CONTINUATIONS)) {
          return;
        }
        continue;
      }
    } else if (depth === 0 && this._is(';')) {
      this._advance();
      return;
    }
    this._advance();
  }
};

// Declarations

/**
 * Parses the content of a namespace or of a file.
 *
 * @param {boolean} nested Whether a closing brace ends the content.
 * @returns {{usings: Array.<Object>, members: Array.<Object>}}
 */
Parser.prototype._parseNamespaceBody = function (nested) {
  var usings = [];
  var members = [];
  var member;
  while (!this._isEnd() && !(nested && this._is('}'))) {
    if (this._is('using')) {
      if (members.length) {
        this._errorHere('\'using\' directives must come before all other declarations');
      }
      member = this._parseUsingDirective();
      if (member) {
        usings.push(member);
      }
    } else if (this._is('namespace')) {
      members.push(this._parseNamespace());
    } else if (this._is('}')) {
      this._errorHere('unexpected \'}\'');
      this._advance();
    } else if (!this._accept(';')) {
      member = this._parseTypeDeclaration();
      if (member) {
        members.push(member);
      }
    }
  }
  return { usings: usings, members: members };
};

Parser.prototype._parseUsingDirective = function () {
  var start = this._advance().start;
  var name;
  if (this._is('static') || (!this._isEnd() && this._tokens[this._index + 1].text === '=')) {
    this._errorHere('\'using static\' and aliases are not supported yet');
    this._skipConstruct();
    return null;
  }
  name = this._parseName();
  if (!this._expect(';')) {
    this._skipLine(name.end);
  }
  return createNode('UsingDirective', start, this._lastEnd, { name: name });
};

/** Skips the rest of the line that contains an offset. */
Parser.prototype._skipLine = function (offset) {
  var line = this._source.getPosition(offset).line;
  while (!this._isEnd() && this._source.getPosition(this._token.start).line === line) {
    this._advance();
  }
};

Parser.prototype._parseNamespace = function () {
  var start = this._advance().start;
  var name = this._parseName();
  var body = { usings: [], members: [] };
  if (this._expect('{')) {
    body = this._parseNamespaceBody(true);
    this._expect('}');
  }
  return createNode('NamespaceDeclaration', start, this._lastEnd,
    { name: name, usings: body.usings, members: body.members });
};

Parser.prototype._parseModifiers = function () {
  var modifiers = [];
  while (this._isKeywordOf(MODIFIERS)) {
    if (modifiers.indexOf(this._token.text) !== -1) {
      this._errorHere('duplicate modifier \'' + this._token.text + '\'');
    }
    modifiers.push(this._advance().text);
  }
  return modifiers;
};

/** Parses a type declared in a file or in a namespace. */
Parser.prototype._parseTypeDeclaration = function () {
  var start = this._token.start;
  var modifiers = this._parseModifiers();
  if (this._is('class')) {
    return this._parseClass(start, modifiers);
  }
  this._reportNotAClass('expected a class or a namespace');
  this._skipConstruct();
  // A stray token, such as a brace, must not stop the caller.
  if (this._token.start === start && !this._isEnd()) {
    this._advance();
  }
  return null;
};

Parser.prototype._reportNotAClass = function (message) {
  if (this._isKeywordOf(TYPE_KEYWORDS)) {
    this._errorHere('\'' + this._token.text + '\' declarations are not supported yet');
  } else if (this._is('[')) {
    this._errorHere('attributes are not supported yet');
  } else {
    this._errorHere(message);
  }
};

Parser.prototype._parseClass = function (start, modifiers) {
  var members = [];
  var name;
  var member;
  this._advance();
  name = this._parseIdentifier();
  if (this._is('<') || this._is(':')) {
    this._errorHere(this._is('<') ? 'generic classes are not supported yet' :
      'base classes are not supported yet');
    while (!this._isEnd() && !this._is('{') && !this._is('}') && !this._is(';')) {
      this._advance();
    }
  }
  if (this._expect('{')) {
    while (!this._isEnd() && !this._is('}')) {
      member = this._parseMember();
      if (member) {
        members.push(member);
      }
    }
    this._expect('}');
  }
  return createNode('ClassDeclaration', start, this._lastEnd,
    { modifiers: modifiers, name: name, members: members });
};

/** Parses a member of a class, or skips it and returns null. */
Parser.prototype._parseMember = function () {
  var start = this._token.start;
  var modifiers = this._parseModifiers();
  var returnType;
  var name;
  if (this._is('class')) {
    return this._parseClass(start, modifiers);
  }
  if (this._is('void')) {
    returnType = this._parsePredefined();
  } else if (this._isTypeStart()) {
    returnType = this._parseType();
  } else {
    this._reportNotAClass('unexpected \'' + this._token.text + '\' in a class');
    this._skipConstruct();
    return null;
  }
  if (this._is('(')) {
    this._error('constructors are not supported yet', returnType.start, returnType.end);
    this._skipConstruct();
    return null;
  }
  if (this._is('<') || this._is('[') || this._is('?') || this._is('*')) {
    this._errorHere('this form of type is not supported yet');
    this._skipConstruct();
    return null;
  }
  name = this._parseIdentifier();
  if (!this._is('(')) {
    this._error(this._is('<') ? 'generic methods are not supported yet' :
      'only methods are supported as class members yet', name.start, name.end);
    this._skipConstruct();
    return null;
  }
  return this._parseMethod(start, modifiers, returnType, name);
};

Parser.prototype._parseMethod = function (start, modifiers, returnType, name) {
  var parameters = this._parseParameters();
  var body = null;
  if (this._is('{')) {
    body = this._parseBlock();
  } else if (this._is('=>')) {
    this._errorHere('expression-bodied members are not supported yet');
    this._skipConstruct();
  } else if (!this._accept(';')) {
    this._expect('{');
    this._skipConstruct();
  }
  return createNode('MethodDeclaration', start, this._lastEnd, {
    modifiers: modifiers,
    returnType: returnType,
    name: name,
    parameters: parameters,
    body: body
  });
};

Parser.prototype._parseParameters = function () {
  var parameters = [];
  var type;
  var name;
  this._advance();
  if (this._accept(')')) {
    return parameters;
  }
  do {
    if (!this._isTypeStart()) {
      this._errorHere('parameter type expected');
      break;
    }
    type = this._parseType();
    if (this._is('[') || this._is('<') || this._is('?')) {
      this._errorHere('this form of type is not supported yet');
      break;
    }
    name = this._parseIdentifier();
    parameters.push(createNode('Parameter', type.start, name.end, { type: type, name: name }));
  } while (this._accept(','));
  this._closeParenthesis();
  return parameters;
};

/** Consumes `)`, skipping what precedes it after an error. */
Parser.prototype._closeParenthesis = function () {
  var depth = 0;
  if (this._expect(')')) {
    return;
  }
  while (!this._isEnd() && !this._is(';') && !this._is('{') && !this._is('}')) {
    if (this._is('(')) {
      depth++;
    } else if (this._is(')')) {
      if (depth === 0) {
        this._advance();
        return;
      }
      depth--;
    }
    this._advance();
  }
};

// Names and types

/** Parses `A` or `A.B.C`. */
Parser.prototype._parseName = function () {
  var first = this._parseIdentifier();
  var node = createNode('IdentifierName', first.start, first.end, { value: first.value });
  var name;
  while (this._accept('.')) {
    name = this._parseIdentifier();
    node = createNode('QualifiedName', first.start, name.end, { left: node, name: name });
  }
  return node;
};

Parser.prototype._isTypeStart = function () {
  return this._token.kind === TokenKind.IDENTIFIER || this._isKeywordOf(PREDEFINED_TYPES);
};

Parser.prototype._parsePredefined = function () {
  var token = this._advance();
  return createNode('PredefinedType', token.start, token.end, { value: token.text });
};

Parser.prototype._parseType = function () {
  return this._isKeywordOf(PREDEFINED_TYPES) ? this._parsePredefined() : this._parseName();
};

// Statements

Parser.prototype._parseBlock = function () {
  var start = this._advance().start;
  var statements = [];
  var statement;
  while (!this._isEnd() && !this._is('}')) {
    statement = this._parseStatement();
    if (statement) {
      statements.push(statement);
    }
  }
  this._expect('}');
  return createNode('Block', start, this._lastEnd, { statements: statements });
};

/** Parses a statement, or skips it and returns null. */
Parser.prototype._parseStatement = function () {
  var start = this._token.start;
  var expression;
  if (this._is('{')) {
    return this._parseBlock();
  }
  if (this._accept(';')) {
    return createNode('EmptyStatement', start, this._lastEnd);
  }
  if (!this._isExpressionStart()) {
    this._errorHere(this._token.kind === TokenKind.KEYWORD ?
      '\'' + this._token.text + '\' is not supported here yet' :
      'unexpected \'' + this._token.text + '\'');
    this._skipConstruct();
    return null;
  }
  expression = this._parseExpression();
  if (this._token.kind === TokenKind.IDENTIFIER && this._isName(expression)) {
    this._error('local variables are not supported yet', expression.start, this._token.end);
    this._skipConstruct();
    return null;
  }
  if (this._token.kind === TokenKind.PUNCTUATOR && !/^[;(){}]$/.test(this._token.text)) {
    this._errorHere('operator \'' + this._token.text + '\' is not supported yet');
    this._skipConstruct();
    return null;
  }
  if (expression.kind !== 'Invocation') {
    this._error('only a method call can be used as a statement', expression.start,
      expression.end);
  }
  // Without the semicolon, the next token most likely starts a statement.
  if (!this._expect(';') && !this._isExpressionStart()) {
    this._skipConstruct();
  }
  return createNode('ExpressionStatement', start, this._lastEnd, { expression: expression });
};

Parser.prototype._isName = function (node) {
  return node.kind === 'IdentifierName' || node.kind === 'PredefinedType' ||
    (node.kind === 'MemberAccess' && this._isName(node.target));
};

// Expressions

Parser.prototype._isExpressionStart = function () {
  switch (this._token.kind) {
  case TokenKind.IDENTIFIER:
  case TokenKind.INTEGER:
  case TokenKind.CHAR:
  case TokenKind.STRING:
    return true;
  case TokenKind.KEYWORD:
    return this._is('true') || this._is('false') || this._is('null') ||
      this._isKeywordOf(PREDEFINED_TYPES);
  default:
    return this._is('(');
  }
};

/** Parses a primary expression followed by member accesses and calls. */
Parser.prototype._parseExpression = function () {
  var node = this._parsePrimary();
  var name;
  var args;
  for (;;) {
    if (this._accept('.')) {
      name = this._parseIdentifier();
      node = createNode('MemberAccess', node.start, name.end, { target: node, name: name });
    } else if (this._is('(')) {
      args = this._parseArguments();
      node = createNode('Invocation', node.start, this._lastEnd,
        { target: node, arguments: args });
    } else {
      return node;
    }
  }
};

Parser.prototype._parseArguments = function () {
  var args = [];
  this._advance();
  if (this._accept(')')) {
    return args;
  }
  do {
    if (!this._isExpressionStart()) {
      this._errorHere('expression expected');
      break;
    }
    args.push(this._parseExpression());
    if (this._token.kind === TokenKind.PUNCTUATOR && !/^[,;(){}]$/.test(this._token.text)) {
      this._errorHere('operator \'' + this._token.text + '\' is not supported yet');
      break;
    }
  } while (this._accept(','));
  this._closeParenthesis();
  return args;
};

/** The caller has checked `_isExpressionStart`. */
Parser.prototype._parsePrimary = function () {
  var token = this._token;
  var expression;
  if (this._isKeywordOf(PREDEFINED_TYPES)) {
    return this._parsePredefined();
  }
  this._advance();
  switch (token.kind) {
  case TokenKind.IDENTIFIER:
    return createNode('IdentifierName', token.start, token.end, { value: token.value });
  case TokenKind.INTEGER:
    return this._createLiteral(token, 'int', token.value);
  case TokenKind.CHAR:
  case TokenKind.STRING:
    return this._createLiteral(token, token.kind, token.value);
  case TokenKind.KEYWORD:
    return token.text === 'null' ? this._createLiteral(token, 'null', null) :
      this._createLiteral(token, 'bool', token.text === 'true');
  default:
    if (!this._isExpressionStart()) {
      this._errorHere('expression expected');
      expression = createNode('IdentifierName', token.end, token.end, { value: '' });
    } else {
      expression = this._parseExpression();
    }
    this._closeParenthesis();
    return createNode('Parenthesized', token.start, this._lastEnd, { expression: expression });
  }
};

Parser.prototype._createLiteral = function (token, type, value) {
  return createNode('Literal', token.start, token.end, { type: type, value: value });
};

module.exports = Parser;
