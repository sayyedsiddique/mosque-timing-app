# One QR for SalahLink

The printed URL is https://salahlink-ffa10.web.app/app/. Keep it unchanged. Run `node install-links/preview.cjs` to generate SalahLink-QR.png and SalahLink-QR.svg in install-links/dist. Firebase currently publishes only dist/coming-soon.

## After both stores are ready

In firebase.json switch hosting.public to `install-links/dist/public` and hosting.predeploy to `["node install-links/build.cjs install-links/production.json"]`. Deploy with `firebase deploy --only hosting --project salahlink-ffa10` after validating the production build below.

Copy example.json to production.json and replace all sample values. Use salahlink-ffa10.web.app, the application-identifier from the signed iOS app (App ID prefix plus bundle ID), the numeric App Store ID and the Play App Signing certificate SHA-256 fingerprint. Confirm the Xcode bundle ID matches and enable Associated Domains for that App ID and provisioning profile.

From the repo root run `node install-links/build.cjs install-links/production.json`. This writes install-links/dist/public. The example config is for local testing only.

Publish dist/public at the host root including .well-known. Serve /app/ as HTML and both /.well-known/assetlinks.json and /.well-known/apple-app-site-association as application/json with HTTPS 200, no redirects or authentication. Configure MIME types manually if your host ignores _headers.

Deploy before installing rebuilt signed apps. Scan with the system camera and tap the prompt on both platforms with the app absent, closed and running. Verify store listings and normal app launch. Test Android using a Play-distributed build. Check verification with `adb shell pm get-app-links com.salahlink.app`. Embedded browsers or disabled link handling may reach the store even when installed. Keep the same host and /app/ path after printing.

Run `node install-links/test.cjs` for redirect checks.
