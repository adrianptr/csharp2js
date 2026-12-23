'use strict';

/**
 * Lexer: splits a C# source file into tokens.
 *
 * Phase 2 covers identifiers, keywords, comments, punctuators, decimal `int`
 * literals, and regular character and string literals. The other forms are
 * recognized and reported as not supported yet.
 */

var tokens = require('./token');

var Token = tokens.Token;
var TokenKind = tokens.TokenKind;
var KEYWORDS = tokens.KEYWORDS;

/**
 * Punctuators, longest first. `>>` and `>>=` are left out: the parser joins
 * adjacent `>` tokens, because `>>` may also close two type argument lists.
 */
var PUNCTUATORS = [
  '<<=',
  '??', '::', '++', '--', '&&', '||', '->', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=',
  '%=', '&=', '|=', '^=', '<<', '=>',
  '{', '}', '[', ']', '(', ')', '.', ',', ':', ';', '+', '-', '*', '/', '%', '&', '|', '^',
  '!', '~', '=', '<', '>', '?'
];

var SIMPLE_ESCAPES = {
  '\'': '\'', '"': '"', '\\': '\\', '0': '\0', 'a': '\x07', 'b': '\b', 'f': '\f', 'n': '\n',
  'r': '\r', 't': '\t', 'v': '\x0B'
};

var MAX_INT = 2147483647;

function isDigit(ch) {
  return ch >= '0' && ch <= '9';
}

function isNewLine(ch) {
  return ch === '\n' || ch === '\r' || ch === '\u0085' || ch === '\u2028' || ch === '\u2029';
}

function isWhitespace(ch) {
  return isNewLine(ch) || /\s/.test(ch);
}

/** Non-ASCII characters are accepted without checking their Unicode class. */
function isIdentifierStart(ch) {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' ||
    (ch >= '\u0080' && !isWhitespace(ch));
}

function isIdentifierPart(ch) {
  return isIdentifierStart(ch) || isDigit(ch);
}

/**
 * @constructor
 * @param {SourceFile} source File to read.
 * @param {DiagnosticBag} diagnostics Receives the lexical errors.
 */
function Lexer(source, diagnostics) {
  this._source = source;
  this._text = source.text;
  this._diagnostics = diagnostics;
  this._pos = 0;
  this._tokens = [];
}

/**
 * Reads the whole file.
 *
 * @returns {Array.<Token>} The tokens; the last one has kind `END`.
 */
Lexer.prototype.tokenize = function () {
  var text = this._text;
  var ch;
  this._skipTrivia();
  while (this._pos < text.length) {
    ch = text.charAt(this._pos);
    if (isIdentifierStart(ch) ||
        (ch === '@' && isIdentifierStart(text.charAt(this._pos + 1)))) {
      this._readIdentifier();
    } else if (isDigit(ch) || (ch === '.' && isDigit(text.charAt(this._pos + 1)))) {
      this._readNumber();
    } else if (ch === '"') {
      this._readString();
    } else if (ch === '\'') {
      this._readChar();
    } else if (/^(?:\$@?|@\$?)"/.test(text.substr(this._pos, 3))) {
      this._readSpecialString();
    } else if (ch === '#') {
      this._readDirective();
    } else {
      this._readPunctuator();
    }
    this._skipTrivia();
  }
  this._push(TokenKind.END, '', text.length);
  return this._tokens;
};

Lexer.prototype._error = function (message, start, end) {
  this._diagnostics.error(message, { source: this._source, start: start, end: end });
};

/** Adds the token that goes from `start` to the current position. */
Lexer.prototype._push = function (kind, value, start) {
  this._tokens.push(new Token(kind, this._text.slice(start, this._pos), value, start, this._pos));
};

Lexer.prototype._skipLine = function () {
  while (this._pos < this._text.length && !isNewLine(this._text.charAt(this._pos))) {
    this._pos++;
  }
};

/** Skips whitespace and comments. */
Lexer.prototype._skipTrivia = function () {
  var text = this._text;
  var pair;
  var end;
  while (this._pos < text.length) {
    pair = text.substr(this._pos, 2);
    if (isWhitespace(pair.charAt(0))) {
      this._pos++;
    } else if (pair === '//') {
      this._skipLine();
    } else if (pair === '/*') {
      end = text.indexOf('*/', this._pos + 2);
      if (end === -1) {
        this._error('unterminated comment', this._pos, this._pos + 2);
        this._pos = text.length;
      } else {
        this._pos = end + 2;
      }
    } else {
      return;
    }
  }
};

Lexer.prototype._readIdentifier = function () {
  var start = this._pos;
  var verbatim = this._text.charAt(start) === '@';
  var name;
  this._pos++;
  while (this._pos < this._text.length && isIdentifierPart(this._text.charAt(this._pos))) {
    this._pos++;
  }
  name = this._text.slice(verbatim ? start + 1 : start, this._pos);
  this._push(!verbatim && KEYWORDS[name] ? TokenKind.KEYWORD : TokenKind.IDENTIFIER, name, start);
};

Lexer.prototype._readNumber = function () {
  var start = this._pos;
  // Reads the longest number-like text, so that a form not supported yet
  // gives a single error instead of several unrelated ones.
  var text = /^(?:[0-9]|\.[0-9])(?:[eE][+-]?[0-9]|[0-9A-Za-z_]|\.[0-9])*/
    .exec(this._text.slice(start))[0];
  var value = 0;
  this._pos += text.length;
  if (!/^[0-9]+$/.test(text)) {
    this._error('this form of numeric literal is not supported yet', start, this._pos);
  } else {
    value = parseInt(text, 10);
    if (value > MAX_INT) {
      this._error('integer literals larger than int are not supported yet', start, this._pos);
      value = 0;
    }
  }
  this._push(TokenKind.INTEGER, value, start);
};

/**
 * Reads an escape sequence; the current position is on the backslash.
 *
 * @returns {string} The characters it stands for.
 */
Lexer.prototype._readEscape = function () {
  var start = this._pos;
  var ch = this._text.charAt(start + 1);
  var match;
  var code;
  if (SIMPLE_ESCAPES.hasOwnProperty(ch)) {
    this._pos += 2;
    return SIMPLE_ESCAPES[ch];
  }
  match = /^\\(?:x([0-9A-Fa-f]{1,4})|u([0-9A-Fa-f]{4})|U([0-9A-Fa-f]{8}))/
    .exec(this._text.substr(start, 10));
  if (match) {
    this._pos += match[0].length;
    code = parseInt(match[1] || match[2] || match[3], 16);
    if (code <= 0xFFFF) {
      return String.fromCharCode(code);
    }
    if (code <= 0x10FFFF) {
      code -= 0x10000;
      return String.fromCharCode(0xD800 + (code >> 10), 0xDC00 + (code & 0x3FF));
    }
  } else {
    // A line break after the backslash is left to the caller.
    this._pos += ch === '' || isNewLine(ch) ? 1 : 2;
  }
  this._error('unrecognized escape sequence', start, this._pos);
  return '';
};

/**
 * Reads the text between two quotes; the current position is on the first.
 *
 * @param {string} quote
 * @returns {?string} The value, or null if the closing quote is missing.
 */
Lexer.prototype._readQuoted = function (quote) {
  var value = '';
  var ch;
  this._pos++;
  while (this._pos < this._text.length) {
    ch = this._text.charAt(this._pos);
    if (ch === quote) {
      this._pos++;
      return value;
    }
    if (isNewLine(ch)) {
      break;
    }
    if (ch === '\\') {
      value += this._readEscape();
    } else {
      value += ch;
      this._pos++;
    }
  }
  return null;
};

Lexer.prototype._readString = function () {
  var start = this._pos;
  var value = this._readQuoted('"');
  if (value === null) {
    this._error('unterminated string literal', start, this._pos);
  }
  this._push(TokenKind.STRING, value || '', start);
};

Lexer.prototype._readChar = function () {
  var start = this._pos;
  var errorCount = this._diagnostics.errorCount;
  var value = this._readQuoted('\'');
  // An invalid escape sequence has already been reported.
  if (value === null) {
    this._error('unterminated character literal', start, this._pos);
  } else if (value.length !== 1 && this._diagnostics.errorCount === errorCount) {
    this._error(value === '' ? 'empty character literal' :
      'too many characters in character literal', start, this._pos);
  }
  this._push(TokenKind.CHAR, value ? value.charCodeAt(0) : 0, start);
};

/** Skips a verbatim or interpolated string, reported as not supported yet. */
Lexer.prototype._readSpecialString = function () {
  var start = this._pos;
  var prefix = /^[$@]+/.exec(this._text.substr(start, 2))[0];
  var verbatim = prefix.indexOf('@') !== -1;
  var body = (verbatim ? /^"(?:[^"]|"")*"?/ : /^"(?:[^"\\\r\n]|\\.)*"?/)
    .exec(this._text.slice(start + prefix.length))[0];
  this._pos += prefix.length + body.length;
  this._error((prefix.indexOf('$') !== -1 ? 'interpolated' : 'verbatim') +
    ' strings are not supported yet', start, start + prefix.length + 1);
  this._push(TokenKind.STRING, '', start);
};

/** Skips a preprocessing directive, reported as not supported yet. */
Lexer.prototype._readDirective = function () {
  var start = this._pos;
  this._skipLine();
  this._error('preprocessing directives are not supported yet', start, this._pos);
};

Lexer.prototype._readPunctuator = function () {
  var start = this._pos;
  var i;
  for (i = 0; i < PUNCTUATORS.length; i++) {
    if (this._text.substr(start, PUNCTUATORS[i].length) === PUNCTUATORS[i]) {
      this._pos += PUNCTUATORS[i].length;
      this._push(TokenKind.PUNCTUATOR, PUNCTUATORS[i], start);
      return;
    }
  }
  this._pos++;
  this._error('unexpected character \'' + this._text.charAt(start) + '\'', start, this._pos);
};

module.exports = Lexer;
