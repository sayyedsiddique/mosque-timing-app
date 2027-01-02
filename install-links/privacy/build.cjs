const fs = require('node:fs');
const path = require('node:path');

module.exports = function buildPrivacy(site, env = process.env) {
  const {
    PRIVACY_OPERATOR: operator = 'Syed Siddique',
    PRIVACY_EMAIL: email = 'salahlinksupport@gmail.com',
    PRIVACY_EFFECTIVE: effective = '2026-12-30',
    PRIVACY_UPDATED: updated = '2027-01-01',

    DELETION_API_URL: api,
  } = env;
  const date = value =>
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value);
  const support =
    env.PRIVACY_RELEASE === 'support' && !process.argv.includes('--draft');
  const approved =
    !support &&
    env.PRIVACY_APPROVED === 'yes' &&
    !process.argv.includes('--draft');
  if (!operator?.trim() || !/^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(email || '')) {
    throw new Error('Invalid privacy contact');
  }
  if (
    approved &&
    (env.RETENTION_VERIFIED !== 'yes' ||
      !date(effective) ||
      !date(updated) ||
      updated < effective ||
      !/^https:\/\/[\w.-]+(:\d+)?\/[\w./-]+$/.test(api || '') ||
      new URL(api).pathname !== '/user/delete-account')
  ) {
    throw new Error('Missing or invalid privacy release configuration');
  }
  if (support && (!date(effective) || !date(updated) || updated < effective)) {
    throw new Error('Invalid policy dates');
  }
  if (!approved && !support && !process.argv.includes('--draft')) {
    throw new Error(
      'Privacy release needs approval. Pass --draft for local drafts only.',
    );
  }
  const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
  const escape = value =>
    value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
  fs.copyFileSync(
    path.join(
      __dirname,
      '../../ios/SalahLink/Images.xcassets/AppIcon.appiconset/Icon-App-60x60@3x.png',
    ),
    path.join(site, 'icon.png'),
  );
  for (const file of ['privacy.css', 'deletion.js']) {
    fs.copyFileSync(path.join(__dirname, file), path.join(site, file));
  }
  for (const [route, title] of [
    ['privacy-policy', 'Privacy Policy'],
    ['delete-account', 'Delete Account'],
  ]) {
    const values = {
      title,
      email: escape(email),
      inApp: read('in-app.html'),
      verification: approved
        ? 'We verify ownership using your registered number and an SMS code. A reason for leaving is optional.'
        : 'Online deletion requests and SMS verification are not yet available.',
      operator: escape(operator),
      origin: approved ? new URL(api).origin : "'none'",
      notice: approved
        ? ''
        : '<p role="alert">Draft for review · Requests are disabled</p>',
      dates: approved
        ? 'Effective ' + effective + ' · Last updated ' + updated
        : 'Effective ' + escape(effective) + ' · Last updated ' + escape(updated) + ' (proposed)',
      retention:
        (approved
          ? ''
          : '<p role="alert">Proposed retention schedule. Technical enforcement has not been verified.</p>') +
        read('retention.html'),
      duration:
        (approved ? '' : 'Proposed target: ') +
        'As soon as possible, within 30 days of verification.',
      contact: '<a href="mailto:' + email + '">' + email + '</a>',
      api: approved ? api : '',
    };
    if (support) {
      values.notice = '';
      values.dates = 'Effective ' + effective + ' · Last updated ' + updated;
      values.retention = read('retention-targets.html').replace('{{contact}}', values.contact);
      values.verification =
        'Email support to request deletion. Account ownership must be verified before deletion. Do not email passwords or verification codes.';
      values.duration =
        'We aim to complete deletion within 30 days of verification. Contact support for confirmation.';
    }
    const template =
      support && route === 'delete-account' ? 'delete-support' : route;
    const html = read('layout.html')
      .replace('{{body}}', read(template + '.html'))
      .replace(/{{(\w+)}}/g, (_, key) => values[key]);
    const dir = path.join(site, route);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
  }
};
