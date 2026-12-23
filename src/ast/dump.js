'use strict';

var NODE_FIELDS = require('./nodes').NODE_FIELDS;

/**
 * Formats a syntax tree as indented text, for tests and debugging. Plain
 * values and identifiers are shown on the line of their node.
 *
 * @param {Object} node
 * @param {string} [indent]
 * @param {string} [label] Name of the field that holds the node.
 * @returns {string} Text ending with a newline.
 */
function dump(node, indent, label) {
  var line = (indent || '') + (label ? label + ': ' : '') + node.kind;
  var children = '';
  NODE_FIELDS[node.kind].forEach(function (name) {
    var value = node[name];
    if (Array.isArray(value)) {
      if (typeof value[0] === 'string') {
        line += ' ' + name + '=' + value.join(',');
      } else {
        value.forEach(function (child) {
          children += dump(child, (indent || '') + '  ', name);
        });
      }
    } else if (value && value.kind === 'Identifier') {
      line += ' ' + name + '=' + value.value;
    } else if (value && value.kind) {
      children += dump(value, (indent || '') + '  ', name);
    } else {
      line += ' ' + name + '=' + JSON.stringify(value);
    }
  });
  return line + '\n' + children;
}

module.exports = dump;
