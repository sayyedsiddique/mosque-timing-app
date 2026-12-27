const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const script = html.match(/<script>([\s\S]+)<\/script>/)[1];
for (const [userAgent, maxTouchPoints, expected] of [
  ['Android', 5, 'android'], ['iPhone', 5, 'ios'], ['iPad', 5, 'ios'],
  ['Macintosh', 5, 'ios'], ['Macintosh', 0], ['Windows', 0],
]) {
  let result;
  vm.runInNewContext(script, {
    navigator: {userAgent, maxTouchPoints},
    document: {getElementById: id => ({href: id})},
    location: {replace: url => {result = url;}},
  });
  assert.equal(result, expected, userAgent);
}
