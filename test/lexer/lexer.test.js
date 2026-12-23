'use strict';

var assert = require('assert');
var test = require('../harness').test;
var SourceFile = require('../../src/source/source-file');
var DiagnosticBag = require('../../src/diagnostics/diagnostic-bag');
var Lexer = require('../../src/lexer/lexer');

/** Returns the tokens as `kind:value`, and the errors as `offset: message`. */
function lex(text) {
  var bag = new DiagnosticBag();
  var tokens = new Lexer(new SourceFile('a.cs', text), bag).tokenize();
  assert.equal(tokens.pop().kind, 'end');
  return {
    tokens: tokens.map(function (token) { return token.kind + ':' + token.value; }),
    errors: bag.getAll().map(function (diag) { return diag.start + ': ' + diag.message; })
  };
}

function values(text) {
  var result = lex(text);
  assert.deepEqual(result.errors, []);
  return result.tokens;
}

test('reads identifiers and keywords', function () {
  assert.deepEqual(values('class Foo _a1 @class var città'), ['keyword:class',
    'identifier:Foo', 'identifier:_a1', 'identifier:class', 'identifier:var',
    'identifier:città']);
});

test('skips comments and whitespace', function () {
  assert.deepEqual(values('a // b\r\n/* c\n * d */e\u00A0f/**/'),
    ['identifier:a', 'identifier:e', 'identifier:f']);
  assert.deepEqual(values(''), []);
  assert.deepEqual(lex('a /* b').errors, ['2: unterminated comment']);
});

test('reads the longest punctuator, except >>', function () {
  assert.deepEqual(values('a<<=b??c>>d=>e'), ['identifier:a', 'punctuator:<<=', 'identifier:b',
    'punctuator:??', 'identifier:c', 'punctuator:>', 'punctuator:>', 'identifier:d',
    'punctuator:=>', 'identifier:e']);
  assert.deepEqual(lex('a ` b').errors, ['2: unexpected character \'`\'']);
});

test('reads int literals', function () {
  assert.deepEqual(values('0 42 2147483647'), ['integer:0', 'integer:42', 'integer:2147483647']);
  assert.deepEqual(values('1.ToString'), ['integer:1', 'punctuator:.', 'identifier:ToString']);
  assert.deepEqual(lex('2147483648').errors,
    ['0: integer literals larger than int are not supported yet']);
});

test('reports each unsupported number once', function () {
  ['1.5', '.5', '1e+3', '0xFF', '1_000', '10L'].forEach(function (text) {
    var result = lex(text);
    assert.equal(result.tokens.length, 1, text);
    assert.deepEqual(result.errors, ['0: this form of numeric literal is not supported yet']);
  });
});

test('decodes escape sequences', function () {
  assert.deepEqual(values('"a\\n\\t\\"\\\\\\0"'), ['string:a\n\t"\\\0']);
  assert.deepEqual(values('"\\x41g\\u0042\\U0001F600"'), ['string:AgB\uD83D\uDE00']);
  assert.deepEqual(lex('"\\q\\U00110000"').errors,
    ['1: unrecognized escape sequence', '3: unrecognized escape sequence']);
});

test('reads character literals as UTF-16 code units', function () {
  assert.deepEqual(values('\'a\' \'\\n\' \'"\''), ['char:97', 'char:10', 'char:34']);
  assert.deepEqual(lex('\'\'').errors, ['0: empty character literal']);
  assert.deepEqual(lex('\'ab\'').errors, ['0: too many characters in character literal']);
  assert.deepEqual(lex('\'a\n').errors, ['0: unterminated character literal']);
  assert.deepEqual(lex('\'\\q\'').errors, ['1: unrecognized escape sequence']);
});

test('strings end at the line break', function () {
  var result = lex('"ab\nc');
  assert.deepEqual(result.errors, ['0: unterminated string literal']);
  assert.deepEqual(result.tokens, ['string:', 'identifier:c']);
  assert.deepEqual(lex('"a\\\nc').errors,
    ['2: unrecognized escape sequence', '0: unterminated string literal']);
});

test('skips the strings not supported yet', function () {
  assert.deepEqual(lex('@"a""\\" b').errors, ['0: verbatim strings are not supported yet']);
  assert.deepEqual(lex('@"a""\\" b').tokens, ['string:', 'identifier:b']);
  assert.deepEqual(lex('$"a\\"" b').tokens, ['string:', 'identifier:b']);
  assert.deepEqual(lex('$@"a" @$"b"').errors, ['0: interpolated strings are not supported yet',
    '6: interpolated strings are not supported yet']);
});
