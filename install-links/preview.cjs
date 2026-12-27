const fs = require('node:fs');
const path = require('node:path');
const qr = require('qrcode');
const site = path.join(__dirname, 'dist', 'coming-soon');
const url = 'https://salahlink-ffa10.web.app/app/';
async function build() {
  fs.mkdirSync(path.join(site, 'app'), {recursive: true});
  for (const name of ['index.html', 'app/index.html']) {
    fs.copyFileSync(path.join(__dirname, 'coming-soon.html'), path.join(site, name));
  }
  fs.copyFileSync(path.join(__dirname, '../ios/SalahLink/Images.xcassets/AppIcon.appiconset/Icon-App-60x60@3x.png'), path.join(site, 'icon.png'));
  for (const ext of ['png', 'svg']) {
    await qr.toFile(path.join(__dirname, 'dist', 'SalahLink-QR.' + ext), url,
      {width: 2000, margin: 4, errorCorrectionLevel: 'Q'});
  }
}
build().catch(error => { console.error(error); process.exitCode = 1; });
