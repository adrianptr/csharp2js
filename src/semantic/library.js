'use strict';

/**
 * Declarations of the part of the .NET base class library that programs can
 * use. The implementation belongs to the runtime.
 */

var symbols = require('./symbols');

var NamespaceSymbol = symbols.NamespaceSymbol;
var TypeSymbol = symbols.TypeSymbol;
var MethodSymbol = symbols.MethodSymbol;
var ParameterSymbol = symbols.ParameterSymbol;

/** Predefined types: C# keyword and name in the `System` namespace. */
var PREDEFINED = {
  'bool': 'Boolean', 'byte': 'Byte', 'char': 'Char', 'decimal': 'Decimal', 'double': 'Double',
  'float': 'Single', 'int': 'Int32', 'long': 'Int64', 'object': 'Object', 'sbyte': 'SByte',
  'short': 'Int16', 'string': 'String', 'uint': 'UInt32', 'ulong': 'UInt64',
  'ushort': 'UInt16', 'void': 'Void'
};

/**
 * Namespaces that common project templates import, declared so that their
 * `using` directives are valid even while they are empty.
 */
var NAMESPACES = ['System.Collections.Generic', 'System.Linq', 'System.Text',
  'System.Threading.Tasks'];

/** Static classes of `System`: return type and parameter types by method. */
var STATIC_CLASSES = {
  Console: [
    'void Write(bool)', 'void Write(char)', 'void Write(int)', 'void Write(object)',
    'void Write(string)',
    'void WriteLine()', 'void WriteLine(bool)', 'void WriteLine(char)', 'void WriteLine(int)',
    'void WriteLine(object)', 'void WriteLine(string)'
  ]
};

/**
 * Creates the symbols of the library. Every compilation needs its own, since
 * the sources add their symbols to the same namespaces.
 *
 * @returns {{globalNamespace: NamespaceSymbol,
 *   types: Object.<string, TypeSymbol>}} `types` holds the predefined types
 *   by keyword, and `null`, the type of the null literal.
 */
function createLibrary() {
  var globalNamespace = new NamespaceSymbol('', null);
  var system = globalNamespace.openNamespace('System');
  var types = Object.create(null);

  function addMethod(type, signature) {
    var match = /^(\w+) (\w+)\((.*)\)$/.exec(signature);
    var parameters = (match[3] ? match[3].split(', ') : []).map(function (keyword, i) {
      return new ParameterSymbol('arg' + i, types[keyword]);
    });
    type.methods[match[2]] = type.methods[match[2]] || [];
    type.methods[match[2]].push(new MethodSymbol(match[2], type, types[match[1]], parameters,
      { isStatic: true }));
  }

  Object.keys(PREDEFINED).forEach(function (keyword) {
    var name = PREDEFINED[keyword];
    types[keyword] = new TypeSymbol(name, system, { keyword: keyword, isLibrary: true });
    system.members[name] = types[keyword];
  });
  types['null'] = new TypeSymbol('<null>', null, { isLibrary: true });

  NAMESPACES.forEach(function (name) {
    name.split('.').reduce(function (parent, part) {
      return parent.openNamespace(part);
    }, globalNamespace);
  });
  Object.keys(STATIC_CLASSES).forEach(function (name) {
    var type = new TypeSymbol(name, system, { isStatic: true, isLibrary: true });
    STATIC_CLASSES[name].forEach(function (signature) {
      addMethod(type, signature);
    });
    system.members[name] = type;
  });
  return { globalNamespace: globalNamespace, types: types };
}

module.exports = {
  createLibrary: createLibrary
};
