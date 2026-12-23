'use strict';

var assert = require('assert');
var test = require('../harness').test;
var cli = require('../../src/cli/main');
var help = require('../../src/cli/help');
var compile = require('../../src/index').compile;
var pkg = require('../../package.json');

/**
 * Runs the CLI with in-memory streams and files.
 *
 * @param {Array.<string>} args
 * @param {Object.<string, string>} [files] Virtual file system.
 * @returns {{code: number, stdout: string, stderr: string}}
 */
function runCli(args, files) {
  var out = { code: 0, stdout: '', stderr: '' };
  files = files || {};
  out.code = cli.run(args, {
    stdout: function (text) { out.stdout += text; },
    stderr: function (text) { out.stderr += text; },
    readFile: function (file) {
      var err;
      if (!files.hasOwnProperty(file)) {
        err = new Error('ENOENT');
        err.code = 'ENOENT';
        throw err;
      }
      return files[file];
    }
  });
  return out;
}

test('--help prints usage on stdout and exits 0', function () {
  var r = runCli(['--help']);
  assert.equal(r.code, cli.EXIT_SUCCESS);
  assert.equal(r.stdout, help.getHelpText());
  assert.equal(r.stderr, '');
  assert.ok(r.stdout.indexOf('Usage: csharp2js [options] <file.cs>...') === 0);
  assert.equal(runCli(['-h', 'a.cs', '-Werror', '-w']).code, cli.EXIT_SUCCESS);
});

test('--version prints the package version', function () {
  var r = runCli(['-v']);
  assert.equal(r.code, cli.EXIT_SUCCESS);
  assert.equal(r.stdout, 'csharp2js ' + pkg.version + '\n');
});

test('help text fits in 80 columns', function () {
  var lines = help.getHelpText().split('\n');
  var i;
  for (i = 0; i < lines.length; i++) {
    assert.ok(lines[i].length <= 80, 'line too long: ' + lines[i]);
  }
});

test('usage errors go to stderr with exit code 2', function () {
  var r = runCli(['--bogus', 'a.cs']);
  assert.equal(r.code, cli.EXIT_USAGE);
  assert.equal(r.stdout, '');
  assert.equal(r.stderr, 'csharp2js: error: unknown option \'--bogus\'\n' +
    'Try \'csharp2js --help\' for more information.\n');
  assert.equal(runCli([]).code, cli.EXIT_USAGE);
  assert.equal(runCli(['a.cs']).code, cli.EXIT_USAGE);
  assert.equal(runCli(['--help', '--bogus']).code, cli.EXIT_USAGE);
});

test('usage warnings follow -w, -Werror and --quiet', function () {
  var files = { 'a.cs': 'class P { static void Main() {} }\n' };
  var args = ['a.cs', '--check', '--minify'];
  var warning = 'csharp2js: warning: \'--minify\' has no effect with \'--check\'\n';
  assert.ok(runCli(args, files).stderr.indexOf(warning) === 0);
  assert.equal(runCli(args.concat(['-w']), files).stderr.indexOf('warning'), -1);
  assert.equal(runCli(args.concat(['--quiet']), files).stderr.indexOf('warning'), -1);
  assert.equal(runCli(args.concat(['-Werror']), files).code, cli.EXIT_USAGE);
});

test('missing input files are compilation errors', function () {
  var r = runCli(['missing.cs', '--check']);
  assert.equal(r.code, cli.EXIT_COMPILE_ERROR);
  assert.equal(r.stderr, 'csharp2js: error: cannot read \'missing.cs\': ' +
    'no such file or directory\n1 error generated.\n');
});

test('a file given twice is loaded once', function () {
  var result = compile({
    inputs: ['a.cs', './a.cs', 'b.cs'],
    readFile: function () { return ''; }
  });
  assert.deepEqual(result.sources.map(function (source) { return source.path; }),
    ['a.cs', 'b.cs']);
});

test('--check succeeds silently on a valid program', function () {
  var r = runCli(['a.cs', '--check'], { 'a.cs': 'class P { static void Main() {} }\n' });
  assert.equal(r.code, cli.EXIT_SUCCESS);
  assert.equal(r.stdout, '');
  assert.equal(r.stderr, '');
});

test('reports that code generation is not implemented yet', function () {
  var r = runCli(['a.cs', '-o', 'a.js'], { 'a.cs': 'class P { static void Main() {} }\n' });
  assert.equal(r.code, cli.EXIT_COMPILE_ERROR);
  assert.equal(r.stderr, 'csharp2js: error: code generation is not implemented yet\n' +
    '1 error generated.\n');
});

test('stops after --error-limit errors', function () {
  var r = runCli(['--check', '--error-limit=2', 'a.cs', 'b.cs', 'c.cs', 'd.cs']);
  assert.equal(r.code, cli.EXIT_COMPILE_ERROR);
  assert.equal(r.stderr.split('\n').filter(function (l) { return / error: /.test(l); }).length, 3);
  assert.ok(/fatal error: too many errors emitted, stopping now/.test(r.stderr));
  assert.ok(/2 errors generated/.test(r.stderr));
  r = runCli(['--check', '--quiet', '--error-limit=1', 'a.cs', 'b.cs']);
  assert.ok(/fatal error: too many errors emitted/.test(r.stderr));
});
