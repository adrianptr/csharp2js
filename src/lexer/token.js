'use strict';

/**
 * Kinds of token.
 *
 * @enum {string}
 */
var TokenKind = {
  IDENTIFIER: 'identifier',
  KEYWORD: 'keyword',
  INTEGER: 'integer',
  CHAR: 'char',
  STRING: 'string',
  PUNCTUATOR: 'punctuator',
  END: 'end'
};

/** Reserved keywords of C# 7.3. Contextual keywords are identifiers. */
var KEYWORDS = Object.create(null);

('abstract as base bool break byte case catch char checked class const continue decimal ' +
  'default delegate do double else enum event explicit extern false finally fixed float for ' +
  'foreach goto if implicit in int interface internal is lock long namespace new null object ' +
  'operator out override params private protected public readonly ref return sbyte sealed ' +
  'short sizeof stackalloc static string struct switch this throw true try typeof uint ulong ' +
  'unchecked unsafe ushort using virtual void volatile while').split(' ')
  .forEach(function (word) {
    KEYWORDS[word] = true;
  });

/**
 * Smallest unit of the source text.
 *
 * @constructor
 * @param {TokenKind} kind
 * @param {string} text Text as written in the source.
 * @param {*} value Name of an identifier (without `@`), value of a literal,
 *   otherwise the text itself.
 * @param {number} start Offset of the first character.
 * @param {number} end Offset after the last character.
 */
function Token(kind, text, value, start, end) {
  this.kind = kind;
  this.text = text;
  this.value = value;
  this.start = start;
  this.end = end;
}

module.exports = {
  TokenKind: TokenKind,
  KEYWORDS: KEYWORDS,
  Token: Token
};
