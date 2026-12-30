const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');


async function build() {
  const config = JSON.parse(fs.readFileSync(path.resolve(process.argv[2]), 'utf8'));
  const {host, appleAppId, storeId, sha256} = config;
  assert.match(host, /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/);
  assert.match(appleAppId, /^[A-Z0-9]{10}\.[\w-]+(?:\.[\w-]+)+$/);
  assert.match(String(storeId), /^[1-9]\d+$/);
  assert.match(sha256, /^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/i);

  assert.equal(host, 'salahlink-ffa10.web.app');
  assert.ok(!/^00(:00){31}$/i.test(sha256), 'Replace the sample fingerprint');
  assert.notEqual(String(storeId), '123456789');

  const output = path.join(__dirname, 'dist');
  const site = path.join(output, 'public');
  for (const dir of ['app', '.well-known']) {
    fs.mkdirSync(path.join(site, dir), {recursive: true});
  }
  const url = 'https://' + host + '/app/';

  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  for (const name of ['index.html', 'app/index.html']) {
    fs.writeFileSync(path.join(site, name), html.replace('APP_ID', storeId));
  }
  require("./privacy/build.cjs")(site);
  function association(name, data) {
    fs.writeFileSync(path.join(site, '.well-known', name), JSON.stringify(data, null, 2));
  }
  association('apple-app-site-association', {
    applinks: {details: [{appIDs: [appleAppId], components: [{'/': '/app/'}]}]},
  });
  association('assetlinks.json', [{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: {namespace: 'android_app', package_name: 'com.salahlink.app',
      sha256_cert_fingerprints: [sha256.toUpperCase()]},
  }]);
  fs.writeFileSync(path.join(site, '_headers'), '/.well-known/*\n  Content-Type: application/json\n');

  console.log('Generated store page for', url);
}
build().catch(error => { console.error(error); process.exitCode = 1; });
