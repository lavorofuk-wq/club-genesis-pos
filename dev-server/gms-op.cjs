'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// The POS is a single browser script. Compile only the named, synchronous
// helpers from our own checkout at startup. Database values are never source.
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function compileHelpers(ranges, expression) {
  const source = ranges.map(([first, next]) => {
    const start = app.indexOf('\nfunction ' + first + '(');
    const end = app.indexOf('\nfunction ' + next + '(', start + 1);
    if (start < 0 || end <= start) throw new Error('Missing POS helper range: ' + first + ' to ' + next);
    return app.slice(start, end);
  }).join('\n');
  return new vm.Script('"use strict";\n' + source + '\n' + expression, { filename: 'pos-op-helpers.js' });
}

module.exports = { compileHelpers };
