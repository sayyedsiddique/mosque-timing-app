# One QR for SalahLink

The printed URL is https://salahlink-ffa10.web.app/app/. Keep it unchanged. Run `node install-links/preview.cjs --draft` to generate SalahLink-QR.png and SalahLink-QR.svg in install-links/dist. Firebase currently publishes only dist/coming-soon.

## After both stores are ready

In firebase.json switch hosting.public to `install-links/dist/public` and hosting.predeploy to `["node install-links/build.cjs install-links/production.json"]`. Deploy with `firebase deploy --only hosting --project salahlink-ffa10` after validating the production build below.

Copy example.json to production.json and replace all sample values. Use salahlink-ffa10.web.app, the application-identifier from the signed iOS app (App ID prefix plus bundle ID), the numeric App Store ID and the Play App Signing certificate SHA-256 fingerprint. Confirm the Xcode bundle ID matches and enable Associated Domains for that App ID and provisioning profile.

From the repo root run `node install-links/build.cjs install-links/production.json`. This writes install-links/dist/public. The example config is for local testing only.

Publish dist/public at the host root including .well-known. Serve /app/ as HTML and both /.well-known/assetlinks.json and /.well-known/apple-app-site-association as application/json with HTTPS 200, no redirects or authentication. Configure MIME types manually if your host ignores _headers.

Deploy before installing rebuilt signed apps. Scan with the system camera and tap the prompt on both platforms with the app absent, closed and running. Verify store listings and normal app launch. Test Android using a Play-distributed build. Check verification with `adb shell pm get-app-links com.salahlink.app`. Embedded browsers or disabled link handling may reach the store even when installed. Keep the same host and /app/ path after printing.

Run `node install-links/test.cjs` for redirect checks.

## Privacy and deletion release gate

Both hosting builds generate /privacy-policy/ and /delete-account/ as directory indexes. The existing Firebase project is salahlink-ffa10. No routing changes are needed. For local review run the following from the repository root.

```sh
node install-links/preview.cjs --draft
node --test install-links/privacy/test.cjs
python3 -m http.server 8080 --bind 127.0.0.1 --directory install-links/dist/coming-soon
```

Open both routes on localhost port 8080. Draft pages disable verification. Never deploy the draft directory. Normal Firebase predeploy runs without --draft and requires release configuration. This also applies to the future store-link build.

Before release, reconcile the draft with approved policy text, actual service providers, storage, logs, backups, SMS delivery and applicable retention obligations. Confirm the backend contract below in staging. Export these public build values into the deployment shell (no secrets or app bearer token).

| Variable | Required value |
| --- | --- |
| PRIVACY_OPERATOR | Optional override for Syed Siddique |
| PRIVACY_EMAIL | Optional override for salahlinksupport@gmail.com |
| PRIVACY_EFFECTIVE, PRIVACY_UPDATED | Approved YYYY-MM-DD dates |
| RETENTION_VERIFIED | Set to yes only after verifying every control in privacy/retention.html and the 30-day verified deletion deadline against production infrastructure |
| DELETION_API_URL | Confirmed full HTTPS URL ending in /user/delete-account on the account service |
| PRIVACY_APPROVED | Set to yes only after approval and staging checks |

Run `node install-links/preview.cjs` and inspect both generated pages. After explicit deployment approval run `firebase deploy --only hosting --project salahlink-ffa10`. Verify anonymous HTTPS access and redirects on mobile and desktop before publishing the app. Store links are https://salahlink-ffa10.web.app/privacy-policy and https://salahlink-ffa10.web.app/delete-account. The app constants live in src/config/privacy.ts. Keep the store disclosures consistent with the published pages.

### Required account server contract (pending)

Only a routing handler is present under backend. The existing DELETE_ACCOUNT constant does not establish that the server implements it. The following is a proposed contract, with no database migrations applied.

* Accept HTTPS JSON POST on the configured /user/delete-account route. Allow only the approved hosting origin for browser CORS, support OPTIONS and return Cache-Control no-store. Redact bodies, identifiers, paths, codes, credentials and phone numbers in gateway, application and provider logs. Never authenticate deletion with the bundled app key, an installation ID or a phone number alone.
* The challenge body is `{"action":"challenge","phoneNumber":"<E.164>"}`. Normalize and validate server-side. Return the same 202 shape `{"challenge":"<random opaque handle>"}` and comparable timing for unknown, ambiguous and eligible numbers. Deliver a random six-digit deletion SMS only to an independently verified, uniquely bound account number. Current registration supplies an unverified number. Establish verified ownership during registration and provide secure legacy account recovery before launch. Reject ambiguous, stale or reassigned bindings. Provide recovery without reinstalling the app.
* Bind each challenge to account, verified number version and deletion purpose. Store only a keyed code digest. Expire after five minutes, invalidate on resend, limit to five attempts, enforce per-number, account and IP send limits and cooldowns, and cap global SMS spend. Return 429 with Retry-After on throttling. Reject unknown fields, oversized bodies, invalid formats and any caller-supplied user ID.
* Submit `{"action":"submit","challenge":"<handle>","code":"<six digits>","reason":"<optional, up to 500 characters>"}`. Verify and consume atomically before accepting. Return 403 for invalid or expired proof. Deduplicate concurrent requests with a unique active job per account. With fresh valid proof return the existing pending state for a duplicate. Reject replay. Return 202 `{"status":"pending"}` only after durable enqueue, or 200 `{"status":"completed"}` only after erasure. Use generic 4xx/5xx errors otherwise. Never expose account records. Notify the verified owner of completion or failure within the disclosed timeframe.
* Use an idempotent worker with retries, reconciliation and escalation of failed jobs. Scope all operations to the verified immutable account ID. Remove credentials, profile, sessions, refresh and notification tokens, installation mappings, linked favourites, settings, prayer and fasting records, history, image originals, derivatives, metadata, reason and other personal records across stores and processors. Purge caches and prevent backup restores from resurrecting data. Preserve shared mosque rows and other contributors. Strip author links, names, image references and identifying metadata from shared timings, removing only that user's contributions if anonymization is impossible. Verify erasure before marking complete.
* While pending, GET /users/{deviceId} must continue returning the profile. On completion revoke all sessions and mappings and return HTTP 410 with `{"code":"ACCOUNT_DELETED"}` for revoked installations on the existing lookup. Use a bounded, purpose-limited keyed digest for revocation if needed and disclose its lifetime. Never return the old user again. Ordinary 404 or null is not proof of deletion. The app checks at startup and on resume. Local guest favourites, reminders, settings and fasting records have no account owner in this client and remain on device. No account token store was found.
* Before release test expired, incorrect and reused proofs, throttling, duplicate jobs, failed worker retries, provider erasure, two accounts sharing one mosque, backup recovery and all previously linked devices. Test cancellation, offline return, pending and completed states on Android and iOS in both themes. Verify the public workflow with no app installed and no signed-in browser session.

### Retention verification before release

The public text in privacy/retention.html is a target until verified. The build flag records operator confirmation only. It does not configure storage or run cleanup.

- Inventory the actual account database, upload bucket, version history, processing vendors, replicas, gateways, error tracking, log exports and backup vaults. Record evidence of expiry settings and test the oldest remaining objects. Include transient files, incomplete uploads, soft deletion, retry queues, cached copies and OCR processors. Do not reset age on copies or migrations.
- Expire original images and derivatives by upload + 30 days or earlier upon account erasure. Include scheduler delays in the limit. Bound application/API logs to 30 days and identifiable analytics, if enabled, to 90 days. Ensure account-linked records are erased on deletion even before normal expiry.
- Process verified requests as soon as possible. Alert before the 30-day deadline and reconcile failed jobs. Revoke credentials, purge the profile and account-linked preferences, and anonymize all contributor links. Preserve only non-identifying community records. Document any legally required exception, restrict access and erase it when the requirement ends.
- Expire backups, snapshots and recovery logs within 30 days of creation. Keep an independently protected record of completed erasures outside the restore set, scoped to the recovery window. Restore into isolation, disable traffic and outbound jobs, replay erasures and revocations, and verify absence of deleted accounts, sessions, mappings, images and attribution before serving traffic. Block promotion if reconciliation fails. Test with a pre-deletion snapshot and a second unaffected account. Retire recovery markers once no recoverable copy can reintroduce the records.
- On-device picker preview removal is best effort when the preview closes. It cannot expire server copies or guarantee cleanup after a crash. Local guest settings and favourites are not tied to an account.

### Email support release

For the approved interim pages use `PRIVACY_RELEASE=support firebase deploy --only hosting --project salahlink-ffa10`. This mode publishes in-app and email instructions with planned retention targets, without a web form or automated verification. It does not enable the automated release. Use --draft only for local review.
