'use strict';

var assert = require('assert');
var test = require('../harness').test;
var compile = require('../../src/index').compile;

/** Checks a program; the result holds the messages, in order. */
function check(files) {
  var names = Object.keys(files);
  return compile({
    inputs: names,
    check: true,
    readFile: function (name) { return files[name]; }
  }).diagnostics.getAll().map(function (diag) { return diag.message; });
}

/** Checks statements in `Main`, with some methods to call. */
function checkBody(statements, members) {
  return check({
    'a.cs': 'using System; namespace A { class P { static void Main() { ' + statements + ' } ' +
      (members || '') + ' } class Q { static void Hidden() {} public static void One(int a) {} ' +
      'void Inst() {} } }'
  });
}

function checkMembers(members) {
  return checkBody('', members);
}

test('accepts a program spread over files in any order', function () {
  assert.deepEqual(check({
    'a.cs': 'using System; using B.C; namespace A { class P { static void Main() { ' +
      'Tool.Run(1); B.C.Tool.Run(2); System.Console.WriteLine(); } } }',
    'b.cs': 'namespace B.C { static class Tool { internal static void Run(long n) { ' +
      'System.Console.WriteLine(n); } } }'
  }), []);
});

test('chooses the best overload', function () {
  var members = 'static void F(double d) {} static void F(object o) {} static void F(byte b) {}' +
    'static void G(int n) {} static void G(uint n) {} static void H(long a, int b) {}' +
    'static void H(int a, long b) {}';
  assert.deepEqual(checkBody('F(1); F(300); F("a"); F(null); G(\'c\');', members), []);
  assert.deepEqual(checkBody('H(1, 1);', members),
    ['the call is ambiguous between \'A.P.H(long, int)\' and \'A.P.H(int, long)\'']);
});

test('reports unknown names', function () {
  assert.deepEqual(checkBody('Consol.WriteLine(x);'), [
    'the name \'Consol\' does not exist in the current context',
    'the name \'x\' does not exist in the current context']);
  assert.deepEqual(checkBody('Console.Foo(); Q.Foo();'), [
    '\'System.Console\' does not contain a definition for \'Foo\', or it is not supported yet',
    '\'A.Q\' does not contain a definition for \'Foo\'']);
  assert.deepEqual(checkMembers('void F(Nope n) {}'),
    ['the type or namespace \'Nope\' could not be found']);
});

test('reports arguments that do not match', function () {
  assert.deepEqual(checkBody('Q.One(); Q.One("a"); Q.One(null); Console.Write();'), [
    'no overload of \'One\' takes 0 arguments',
    'argument 1: cannot convert from \'string\' to \'int\'',
    'argument 1: cannot convert from \'<null>\' to \'int\'',
    'no overload of \'Write\' takes 0 arguments']);
  assert.deepEqual(checkBody('Console.WriteLine(Console.WriteLine());'),
    ['no overload of \'WriteLine\' accepts (void)']);
  assert.deepEqual(checkBody('F(255); F(256);', 'static void F(byte b) {}'),
    ['argument 1: cannot convert from \'int\' to \'byte\'']);
});

test('checks accessibility and static members', function () {
  assert.deepEqual(checkBody('Q.Hidden(); I(); Q.Inst(); N.F();',
    'void I() { I(); } class N { static void F() {} public static void G() { Main(); } }'), [
    '\'A.Q.Hidden()\' is inaccessible due to its protection level',
    'an object is required to call the instance method \'A.P.I()\'',
    '\'A.Q.Inst()\' is inaccessible due to its protection level',
    '\'A.P.N.F()\' is inaccessible due to its protection level']);
});

test('tells types, methods and values apart', function () {
  assert.deepEqual(checkBody('Console("a"); Console.Write(Console); Console.Write(Main); ' +
    '"a"(); System(); null.F();'), [
    '\'System.Console\' is a type, not a method',
    '\'System.Console\' is a type, not a value',
    'the method \'Main\' must be called with parentheses',
    'this expression is not a method',
    '\'System\' is a namespace, not a method',
    'null has no members']);
});

test('checks using directives', function () {
  var main = ' class P { static void Main() {} }';
  assert.deepEqual(check({ 'a.cs': 'using System.Linq;' + main }), []);
  assert.deepEqual(check({ 'a.cs': 'using Foo;using System.Foo;using System.Console;' + main }), [
    'the type or namespace \'Foo\' could not be found',
    '\'Foo\' does not exist in the namespace \'System\' or is not supported yet',
    '\'System.Console\' is a type; a using directive needs a namespace']);
  assert.deepEqual(check({ 'a.cs': 'using System;using System;' + main }),
    ['the namespace \'System\' is already imported here']);
  assert.deepEqual(check({ 'a.cs': 'using A;using B;namespace A{class T{}}namespace B{class T{}}' +
    'class P{static void Main(){}void F(T t){}}' }),
  ['\'T\' is ambiguous between \'A.T\' and \'B.T\'']);
});

test('checks declarations', function () {
  assert.deepEqual(checkMembers('void F(int a) {} void F(int b) {}'),
    ['\'A.P.F(int)\' is already declared']);
  assert.deepEqual(checkMembers('class F {} void F() {}'), ['\'A.P.F\' is already declared']);
  assert.deepEqual(checkMembers('void F(int a, int a) {}'), ['duplicate parameter \'a\'']);
  assert.deepEqual(checkMembers('void P() {} class P {}').sort(), [
    'a member cannot have the name of its class', 'a member cannot have the name of its class']);
  assert.deepEqual(checkMembers('int F() {}'),
    ['\'A.P.F()\': not all code paths return a value']);
  assert.deepEqual(checkMembers('void F();'), ['\'A.P.F()\' must have a body']);
  assert.deepEqual(checkMembers('static class S { void F() {} }'),
    ['\'A.P.S.F()\': a static class cannot have instance members']);
  assert.deepEqual(checkMembers('void F(Console c) {}'),
    ['the static class \'System.Console\' cannot be used as a type here']);
});

test('checks modifiers', function () {
  assert.deepEqual(checkMembers('protected internal void F() {} private protected void G() {}'),
    []);
  assert.deepEqual(checkMembers('public private void F() {} readonly void G() {} ' +
    'virtual void H() {}'), [
    'conflicting access modifiers on \'F\'',
    'the modifier \'readonly\' is not valid for a method',
    'the modifier \'virtual\' is not supported yet']);
  assert.deepEqual(check({ 'a.cs': 'private class P { static void Main() {} }' }),
    ['only nested classes can be private or protected']);
});

test('needs exactly one entry point', function () {
  assert.deepEqual(check({ 'a.cs': '' }),
    ['the program has no static \'Main\' method to start from']);
  assert.deepEqual(check({ 'a.cs': 'class P { void Main() {} }' }),
    ['the program has no static \'Main\' method to start from']);
  assert.deepEqual(checkMembers('class N { static void Main() {} }'),
    ['the program has more than one \'Main\' method']);
});

test('names of Object.prototype are ordinary names', function () {
  assert.deepEqual(checkBody('toString(); hasOwnProperty();',
    'static void toString() {} class constructor {}'),
  ['the name \'hasOwnProperty\' does not exist in the current context']);
});
