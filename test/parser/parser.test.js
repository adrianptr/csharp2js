'use strict';

var assert = require('assert');
var test = require('../harness').test;
var SourceFile = require('../../src/source/source-file');
var DiagnosticBag = require('../../src/diagnostics/diagnostic-bag');
var Lexer = require('../../src/lexer/lexer');
var Parser = require('../../src/parser/parser');
var dump = require('../../src/ast/dump');

var PROGRAM = 'using System;\nnamespace A.B\n{\n  public static class P\n  {\n' +
  '    static void Main(string a, int b) { ; { F((1), \'c\', "s", null).G(); } }\n' +
  '    int F() { }\n  }\n}\n';

function parse(text) {
  var bag = new DiagnosticBag();
  var source = new SourceFile('a.cs', text);
  var ast = new Parser(source, new Lexer(source, bag).tokenize(), bag).parseCompilationUnit();
  return {
    ast: ast,
    errors: bag.getAll().map(function (diag) { return diag.start + ': ' + diag.message; })
  };
}

/** Parses statements; the offsets of the errors are relative to them. */
function statementErrors(text) {
  var prefix = 'class P{void M(){';
  return parse(prefix + text + '}}').errors.map(function (error) {
    var parts = /^(\d+)(.*)$/.exec(error);
    return (parts[1] - prefix.length) + parts[2];
  });
}

function memberErrors(text) {
  return parse('class P{' + text + '}').errors.map(function (error) {
    return error.replace(/^\d+: /, '');
  });
}

test('builds the tree of a program', function () {
  var result = parse(PROGRAM);
  assert.deepEqual(result.errors, []);
  assert.equal(dump(result.ast), [
    'CompilationUnit',
    '  usings: UsingDirective',
    '    name: IdentifierName value="System"',
    '  members: NamespaceDeclaration',
    '    name: QualifiedName name=B',
    '      left: IdentifierName value="A"',
    '    members: ClassDeclaration modifiers=public,static name=P',
    '      members: MethodDeclaration modifiers=static name=Main',
    '        returnType: PredefinedType value="void"',
    '        parameters: Parameter name=a',
    '          type: PredefinedType value="string"',
    '        parameters: Parameter name=b',
    '          type: PredefinedType value="int"',
    '        body: Block',
    '          statements: EmptyStatement',
    '          statements: Block',
    '            statements: ExpressionStatement',
    '              expression: Invocation',
    '                target: MemberAccess name=G',
    '                  target: Invocation',
    '                    target: IdentifierName value="F"',
    '                    arguments: Parenthesized',
    '                      expression: Literal type="int" value=1',
    '                    arguments: Literal type="char" value=99',
    '                    arguments: Literal type="string" value="s"',
    '                    arguments: Literal type="null" value=null',
    '      members: MethodDeclaration name=F',
    '        returnType: PredefinedType value="int"',
    '        body: Block',
    ''
  ].join('\n'));
});

test('nodes cover their source text', function () {
  var ast = parse(PROGRAM).ast;
  var method = ast.members[0].members[0].members[1];
  assert.equal(PROGRAM.slice(ast.usings[0].start, ast.usings[0].end), 'using System;');
  assert.equal(PROGRAM.slice(method.start, method.end), 'int F() { }');
  assert.equal(PROGRAM.slice(method.name.start, method.name.end), 'F');
});

test('reports a missing token after the previous one', function () {
  assert.deepEqual(statementErrors('F()\nG();'), ['3: \';\' expected']);
  assert.deepEqual(statementErrors('F(1;G();'), ['3: \')\' expected']);
  assert.deepEqual(statementErrors('F(1,);'), ['4: expression expected']);
  assert.deepEqual(statementErrors('F.();'), ['2: identifier expected']);
  assert.deepEqual(parse('class P{').errors, ['8: \'}\' expected']);
});

test('only calls are statements', function () {
  assert.deepEqual(statementErrors('a.b;'),
    ['0: only a method call can be used as a statement']);
  assert.deepEqual(statementErrors('int.Parse("1");'), []);
});

test('skips unsupported statements and goes on', function () {
  assert.deepEqual(statementErrors('if(a){F();}else{G();}1;'),
    ['0: \'if\' is not supported here yet', '21: only a method call can be used as a statement']);
  assert.deepEqual(statementErrors('int x=1;var y=2;A.B z;'), [
    '0: local variables are not supported yet', '8: local variables are not supported yet',
    '16: local variables are not supported yet']);
  assert.deepEqual(statementErrors('F(1+2);G();'), ['3: operator \'+\' is not supported yet']);
  assert.deepEqual(statementErrors('a=1;'), ['1: operator \'=\' is not supported yet']);
});

test('skips unsupported members and goes on', function () {
  assert.deepEqual(memberErrors('int a=1;P(){} int B{get{return 1;}} void F<T>(){} void G(){}'), [
    'only methods are supported as class members yet',
    'constructors are not supported yet',
    'only methods are supported as class members yet',
    'generic methods are not supported yet'
  ]);
  assert.deepEqual(memberErrors('int F()=>1;'),
    ['expression-bodied members are not supported yet']);
  assert.deepEqual(memberErrors('static static void F(){}'), ['duplicate modifier \'static\'']);
  assert.deepEqual(memberErrors('void class(){}'),
    ['identifier expected; \'class\' is a keyword']);
});

test('checks the content of a file', function () {
  assert.deepEqual(parse('class A{} using B;').errors,
    ['10: \'using\' directives must come before all other declarations']);
  assert.deepEqual(parse('using').errors, ['5: identifier expected']);
  assert.deepEqual(parse('} class A{}').errors, ['0: unexpected \'}\'']);
  assert.deepEqual(parse('enum E{A} class A{}').errors,
    ['0: \'enum\' declarations are not supported yet']);
  assert.deepEqual(parse('int x;').errors, ['0: expected a class or a namespace']);
});

test('damaged sources never crash the parser and always give an error', function () {
  var inserted = ['{', '}', '(', ')', ';', '.', ',', '"', '<', ' using ', ' class ', ' int '];
  var last = PROGRAM.lastIndexOf('}');
  var i;
  function parseAt(offset, text) {
    parse(PROGRAM.slice(0, offset) + text + PROGRAM.slice(offset));
  }
  for (i = 0; i < PROGRAM.length; i++) {
    inserted.forEach(parseAt.bind(null, i));
    parse(PROGRAM.slice(0, i) + PROGRAM.slice(i + 1));
    if (i > PROGRAM.indexOf('namespace') && i <= last) {
      assert.ok(parse(PROGRAM.slice(0, i)).errors.length > 0, 'no error when cut at ' + i);
    }
  }
});
