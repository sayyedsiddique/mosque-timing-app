const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const build = require('./build.cjs');
const api = 'https://example.invalid/user/delete-account';

test('release needs configuration and renders both pages', t => {
  const site = fs.mkdtempSync(require('node:os').tmpdir() + '/salahlink-');
  t.after(() => fs.rmSync(site, { recursive: true }));
  const env = {
    PRIVACY_APPROVED: 'yes',
    PRIVACY_OPERATOR: 'Test & Co',
    PRIVACY_EMAIL: 'test@example.invalid',
    PRIVACY_EFFECTIVE: '2026-01-01',
    PRIVACY_UPDATED: '2026-01-02',
    RETENTION_VERIFIED: 'yes',
    DELETION_API_URL: api,
  };
  assert.throws(() => build(site, {}));
  assert.throws(() =>
    build(site, { ...env, DELETION_API_URL: api.replace('https:', 'http:') }),
  );
  assert.throws(() => build(site, { ...env, PRIVACY_OPERATOR: '' }));
  assert.throws(() => build(site, { ...env, RETENTION_VERIFIED: undefined }));
  build(site, env);
  for (const route of ['privacy-policy', 'delete-account']) {
    const html = fs.readFileSync(site + '/' + route + '/index.html', 'utf8');
    assert.match(html, /within 30 days of upload/);
    assert.match(html, /90 days/);
    assert.match(html, /within 30 days of verification/);
    assert.match(html, /Database backups expire within 30 days/);
    assert.doesNotMatch(html, /{{|pending approval/);
    assert.ok(html.includes(env.PRIVACY_EMAIL));
    if (route === 'delete-account') assert.ok(html.includes(api));
    else {
      assert.equal(html.match(/<h2[ >]/g).length, 16);
      assert.match(html, /Test &amp; Co/);
      assert.match(html, /href="\/delete-account\/"/);
      assert.match(html, /2026-01-02/);
    }
  }
});

function browser(fetch) {
  const nodes = {};
  const select = key =>
    (nodes[key] ??= { value: '', reportValidity: () => true, reset: () => {} });
  select('form').dataset = { api };
  vm.runInNewContext(fs.readFileSync(__dirname + '/deletion.js', 'utf8'), {
    fetch,
    document: { querySelector: select },
    AbortController,
    setTimeout,
    clearTimeout,
  });
  return {
    send: select('#send').onclick,
    submit: () => select('form').onsubmit({ preventDefault() {} }),
    message: () => select('[role=status]').textContent,
  };
}

for (const [status, result, expected] of [
  [403, {}, /Invalid or expired/],
  [429, {}, /Too many/],
  [500, {}, /Unable/],
  [200, {}, /Unable/],
  [202, { status: 'pending' }, /submitted successfully/],
  [200, { status: 'completed' }, /successfully deleted/],
  [0, {}, /internet connection/],
]) {
  test('submission ' + expected, async () => {
    let calls = 0;
    const page = browser(async (url, options) => {
      calls++;
      assert.equal(url, api);
      const { action, challenge } = JSON.parse(options.body);
      if (action === 'challenge')
        return { ok: true, json: async () => ({ challenge: 'opaque' }) };
      assert.equal(challenge, 'opaque');
      if (!status) throw new Error();
      return { status, ok: status < 300, json: async () => result };
    });
    await page.send();
    await Promise.all([page.submit(), page.submit()]);
    assert.equal(calls, 2);
    assert.match(page.message(), expected);
  });
}

test('support release publishes email instructions with qualified retention targets', t => {
  const site = fs.mkdtempSync(require('node:os').tmpdir() + '/salahlink-');
  t.after(() => fs.rmSync(site, { recursive: true }));
  build(site, { PRIVACY_RELEASE: 'support' });
  for (const route of ['privacy-policy', 'delete-account']) {
    const html = fs.readFileSync(site + '/' + route + '/index.html', 'utf8');
    assert.match(html, /mailto:salahlinksupport@gmail\.com/);
    assert.match(html, /Syed Siddique/);
    assert.match(html, /Profile → Settings → Delete Account/);
    assert.match(html, /planned retention limits/);
    assert.match(html, /within 30 days of upload/);
    assert.match(html, /within 30 days of verification/);
    assert.doesNotMatch(
      html,
      /{{|Draft|Proposed|automatically delete|<form|<script/,
    );
  }
});

test('email deletion page explains confirmation, guest access and safe verification', t => {
  const site = fs.mkdtempSync(require('node:os').tmpdir() + '/salahlink-');
  t.after(() => fs.rmSync(site, { recursive: true }));
  build(site, { PRIVACY_RELEASE: 'support', PRIVACY_EMAIL: 'help@example.org' });
  const html = fs.readFileSync(site + '/delete-account/index.html', 'utf8');
  assert.match(html, /Account deleted/);
  assert.match(html, /guest use/);
  assert.match(html, /Never email passwords/);
  const link = html.match(/href="(mailto:[^"]+\?subject=[^"]+)"/)[1];
  const url = new URL(link.replaceAll('&amp;', '&'));
  assert.equal(url.pathname, 'help@example.org');
  assert.equal(url.searchParams.get('subject'), 'Delete my SalahLink account');
  assert.match(url.searchParams.get('body'), /associated personal data/);
});
