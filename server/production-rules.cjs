'use strict';

const { isDeepStrictEqual } = require('node:util');
const baseline = require('../database.rules.json');
const { devRules } = require('../dev-server/rules.cjs');

// Translate only root references, including multi-segment child paths. Never
// deploy the isolated policy's root or its access rules on the shared project.
function sharedPaths(node) {
  const json = JSON.stringify(node).replace(/child\('(pos|backup)-dev(?=['/])/g, "child('$1");
  if (/(pos|backup)-dev/.test(json)) throw new Error('Unmapped development path in cashier rules');
  return JSON.parse(json);
}

function productionRules() {
  const result = structuredClone(baseline);
  const isolated = devRules().rules;
  for (const name of ['pos', 'backup']) {
    const source = name + '-dev';
    // Reusing the common policy is safe only while both baseline branches
    // have the same guards, validators and indexes after path translation.
    if (!isDeepStrictEqual(result.rules[name], sharedPaths(baseline.rules[source]))) {
      throw new Error('Review divergent production rules before updating ' + name);
    }
    result.rules[name] = sharedPaths(isolated[source]);
  }
  // The cashier-only read on pos/_bizDayOperation/type also serves as the
  // client readiness check, even before a business operation has been saved.
  return result;
}

module.exports = { productionRules };
