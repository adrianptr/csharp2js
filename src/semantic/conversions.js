'use strict';

/** Implicit numeric conversions, by keyword of the source type. */
var NUMERIC = {
  'sbyte': ['short', 'int', 'long', 'float', 'double', 'decimal'],
  'byte': ['short', 'ushort', 'int', 'uint', 'long', 'ulong', 'float', 'double', 'decimal'],
  'short': ['int', 'long', 'float', 'double', 'decimal'],
  'ushort': ['int', 'uint', 'long', 'ulong', 'float', 'double', 'decimal'],
  'int': ['long', 'float', 'double', 'decimal'],
  'uint': ['long', 'ulong', 'float', 'double', 'decimal'],
  'long': ['float', 'double', 'decimal'],
  'ulong': ['float', 'double', 'decimal'],
  'char': ['ushort', 'int', 'uint', 'long', 'ulong', 'float', 'double', 'decimal'],
  'float': ['double']
};

/** Ranges of the types that accept an `int` constant holding a valid value. */
var CONSTANT_RANGES = {
  'sbyte': [-128, 127],
  'byte': [0, 255],
  'short': [-32768, 32767],
  'ushort': [0, 65535],
  'uint': [0, 4294967295],
  'ulong': [0, Infinity]
};

/** Signed types preferred to the unsigned ones, all else being equal. */
var PREFERRED = {
  'sbyte': ['byte', 'ushort', 'uint', 'ulong'],
  'short': ['ushort', 'uint', 'ulong'],
  'int': ['uint', 'ulong'],
  'long': ['ulong']
};

function isIn(table, from, to) {
  return !!from.keyword && table.hasOwnProperty(from.keyword) &&
    table[from.keyword].indexOf(to.keyword) !== -1;
}

/**
 * Tells whether a type is a value type.
 *
 * @param {TypeSymbol} type
 * @returns {boolean}
 */
function isValueType(type) {
  return !!type.keyword && type.keyword !== 'string' && type.keyword !== 'object' &&
    type.keyword !== 'void';
}

/**
 * Finds the implicit conversion between two types.
 *
 * @param {TypeSymbol} from
 * @param {TypeSymbol} to
 * @returns {?string} `identity`, `numeric`, `boxing`, `reference`, or null
 *   if there is none.
 */
function classifyTypes(from, to) {
  if (from === to) {
    return from.keyword === 'void' ? null : 'identity';
  }
  if (from.keyword === 'void') {
    return null;
  }
  if (from.name === '<null>') {
    return isValueType(to) || to.keyword === 'void' ? null : 'reference';
  }
  if (isIn(NUMERIC, from, to)) {
    return 'numeric';
  }
  if (to.keyword === 'object') {
    return isValueType(from) ? 'boxing' : 'reference';
  }
  return null;
}

/**
 * Finds the implicit conversion of an expression. Unlike other `int`
 * expressions, a constant also converts to the smaller types that can hold
 * its value.
 *
 * @param {Object} expression Bound expression.
 * @param {TypeSymbol} to
 * @returns {?string} As for `classifyTypes`.
 */
function classify(expression, to) {
  var result = classifyTypes(expression.type, to);
  var range;
  if (!result && expression.kind === 'Literal' && expression.type.keyword === 'int' &&
      CONSTANT_RANGES.hasOwnProperty(to.keyword)) {
    range = CONSTANT_RANGES[to.keyword];
    return expression.value >= range[0] && expression.value <= range[1] ? 'numeric' : null;
  }
  return result;
}

/**
 * Compares two target types for the same expression.
 *
 * @param {Object} expression Bound expression that converts to both.
 * @param {TypeSymbol} a
 * @param {TypeSymbol} b
 * @returns {number} Positive if `a` is better, negative if `b` is, else 0.
 */
function compareTargets(expression, a, b) {
  var aToB;
  var bToA;
  if (a === b) {
    return 0;
  }
  if (expression.type === a || expression.type === b) {
    return expression.type === a ? 1 : -1;
  }
  aToB = classifyTypes(a, b) !== null;
  bToA = classifyTypes(b, a) !== null;
  if (aToB !== bToA) {
    return aToB ? 1 : -1;
  }
  return isIn(PREFERRED, a, b) ? 1 : (isIn(PREFERRED, b, a) ? -1 : 0);
}

module.exports = {
  isValueType: isValueType,
  classify: classify,
  compareTargets: compareTargets
};
