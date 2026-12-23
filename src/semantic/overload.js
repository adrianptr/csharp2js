'use strict';

var conversions = require('./conversions');

function isApplicable(method, args) {
  return method.parameters.length === args.length && args.every(function (arg, i) {
    return conversions.classify(arg, method.parameters[i].type) !== null;
  });
}

/** Tells whether `a` is better for some argument and never worse than `b`. */
function isBetter(a, b, args) {
  var better = false;
  var worse = false;
  args.forEach(function (arg, i) {
    var result = conversions.compareTargets(arg, a.parameters[i].type, b.parameters[i].type);
    better = better || result > 0;
    worse = worse || result < 0;
  });
  return better && !worse;
}

/**
 * Chooses the overload to call.
 *
 * @param {Array.<MethodSymbol>} methods Candidates.
 * @param {Array.<Object>} args Bound arguments.
 * @returns {{method: ?MethodSymbol, applicable: Array.<MethodSymbol>}}
 *   `method` is null if no candidate accepts the arguments (`applicable` is
 *   then empty) or if the call is ambiguous.
 */
function resolveOverload(methods, args) {
  var applicable = methods.filter(function (method) {
    return isApplicable(method, args);
  });
  var best = applicable.filter(function (method) {
    return applicable.every(function (other) {
      return other === method || isBetter(method, other, args);
    });
  });
  return { method: best[0] || null, applicable: applicable };
}

module.exports = resolveOverload;
