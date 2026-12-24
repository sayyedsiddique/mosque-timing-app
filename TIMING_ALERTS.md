# Timing Change Alerts

## Deployment boundary

The mobile app subscribes by installation and canonical placeId. This repository has a route helper but no running schedule service, database migrations or FCM sender. Deploy the two endpoints and worker below before enabling Firebase in a release. No client sends pushes or decides that an edit has been approved. The pure TypeScript helper in backend/timingEvent.ts uses the app's clock parser and can be packaged with src/utils/nextJamaat.ts for the service.

Favourites and preferences are shared locally across guest and registered sessions. Logout resets the registration installation ID. The next replacement moves the same device preferences to the guest installation. Reinstall starts with local defaults. There is no existing cross-device favourites API or account login that downloads favourites. To support that later, restore the authenticated user's favourites into AppContext before initial subscription sync and isolate them on logout. Never infer identity from a submitted user ID.

## HTTP contract

Use HTTPS under NODE_API_BASE_URL. The existing Axios client provides the app's shared bearer. It cannot prove installation ownership. Before production, require per-installation proof for both guest and registered writes, including transfers, and integrate the issued credential with the client. Bind registration to a verified device session, rate limit and redact tokens, credentials, favourites and request bodies from logs. Return no recipient lists.

`PUT /notifications/timing-subscription` replaces the complete installation subscription. The JSON body has the following fields.

| Field | Meaning |
|---|---|
| installationId | Current app installation string |
| previousInstallationId | Last known installation string or null. On logout retire the verified previous mapping atomically |
| platform | android or ios |
| enabled | Boolean, true only with permission, master notifications, alerts and favourites |
| token | Current FCM registration token, null when disabled |
| placeIds | Unique canonical strings, empty when disabled |

Return 204 after commit, including identical requests and already absent deletes. Validate IDs and body size, reject invalid requests with 400, failed authentication with 401/403, and throttle with 429. Never let an unverified previousInstallationId reassign another device. The client serializes replacements, retries after failures with backoff, and resyncs on restart, reconnect, token refresh, permission or preference changes and resume. Rotation must replace the old token. Expire abandoned installations and remove unregistered tokens. Offline opt-outs take effect on the server after synchronization.

`GET /mosques/details?placeId=<encoded ID>` returns 200 with a JSON object containing data, one mosque in the same format as a row of GET /mosques/nearby, even outside the user's search radius. Return placeId, name, address, latitude, longitude, distanceKm, isVerified, image metadata where available and the active prayerSchedule. Include IANA timezone, effectiveFrom and effectiveUntil as local calendar dates and prayerTimes with fajr, dhuhr, asr, maghrib, isha and jumma array. Use local HH:mm strings for azaan and jamaat. For a removed schedule send null and no obsolete prayerTimings. Return 404 for a deleted mosque. Nearby and details must read the same committed version. Preserve the existing PUT /mosques/prayer-times response including requiresReview or pending status.

## Server storage and delivery

Use backend-managed recipients so removals, token rotation and opt-outs can be rechecked immediately before send. Public mosque topics would allow arbitrary subscriptions and prevent this filtering.

1. Store installations with a unique installation ID, unique token, platform, enabled flag, last-seen time and verified owner. Store memberships keyed by (installation ID, placeId), indexed by placeId, with cascade deletion. Keep these private. Use a per-mosque monotonically increasing positive safe integer revision that survives removal and recreation.
2. In the schedule write transaction lock the active version. Validate, persist and read back the new active version. Run this on approval or effective-date activation for delayed updates. Skip rejected, draft, failed and initial writes. Map each occurrence to a stable key and display label, including Friday slots and seasonal prayers. Compare sunset rules using sunsetOffsetMinutes instead of daily calculated values. Use null for unavailable values and an empty map for full removal. The helper expects canonical local wall times. Do not pass timezone-converted device times.
3. Call timingEvent with old and new maps plus a server UUID eventId, placeId, mosqueName, timezone, scheduleVersion and ISO UTC updatedAt. For a non-null result insert one transactional outbox record unique on (placeId, scheduleVersion). Publish only after commit. A rollback must discard the event. An unchanged retry produces no event. Multiple changes, additions, removals and rule changes use consolidated copy.
4. A worker claims committed rows, skips superseded versions, selects distinct currently enabled member devices, and records delivery by (eventId, installationId). Lease work atomically, recheck membership on retries and skip accepted deliveries. Use Firebase Admin credentials only on the server. Retry transient failures with jitter and bounded backoff, dead-letter permanent payload failures, and delete invalid registrations only if the failed token still matches. Provider acceptance followed by a worker crash can cause redelivery. Use stable IDs and collapse identifiers to mitigate this.
5. Use the helper result as string-valued FCM data, including title, body and JSON-encoded changes. Limit payload size, omitting changes if necessary. The app reads the active schedule from the API, never from the diff. Use short expiration and discard stale sends. For Android use high-priority data-only messages with no notification block so Notifee displays once. For iOS use an APNs alert with the same title and body, default sound, content-available 1, alert push type, priority 10 and an apns-collapse-id derived from the event ID. Keep all data fields alongside the alert. Foreground display uses Notifee. No user data belongs in the payload.

## Native configuration

- Use the project's supported Node version and npm install with --legacy-peer-deps. Register Android com.chatmosquefinder and place google-services.json in android/app. The Gradle plugin activates when present.
- Set the final iOS bundle identifier in both build configurations before registration. Add GoogleService-Info.plist to the ChatMosqueFinder target and Copy Bundle Resources in Xcode. Run pod install in ios and open the workspace. Enable Push Notifications for the App ID, provision development and distribution profiles, check the signed aps-environment and Remote notifications background mode, and upload the APNs key, team ID and key ID to Firebase. Keep Firebase delegate proxying enabled. Never ship the APNs key or service account.
- Without Firebase configuration the app skips push registration. Existing local reminders still work. Review privacy disclosures for device tokens, favourite IDs and local nearby schedule storage.

## Verification

Run `node_modules/.bin/tsc --noEmit` and `node_modules/.bin/jest --runInBand --watchman=false --detectOpenHandles`. Also follow NOTIFICATION_RELEASE.md and verify on signed Android and iOS devices with a staging service.

1. Start with no favourites, grant permission via Profile and add two favourites. Check one replacement per changed set, persistence after restart, token rotation, logout migration, denial and recovery via Settings. Test an offline removal followed by reconnect. Check that the removed mosque, disabled alerts and unrelated mosques receive no further sends.
2. Test first creation, rejected and pending submissions, failed saves, equivalent 12/24-hour edits, a changed Friday slot, multiple changes, removal, sunset rule changes and normal daily drift. Check outbox count and the copy on both devices. Replay the same version and an older one.
3. Repeat taps in foreground, background and after normal termination. Check out-of-radius details, offline retry and a deleted mosque. Verify the Home card, correct mosque timezone and one reminder source. Move Asr from 16:30 to 16:45 with a ten-minute lead and check that 16:20 disappears and 16:35 is scheduled only if future. Repeat with travel pause and reminders disabled.
4. Disable alerts alone. Confirm existing reminders persist and refresh when the app resumes. With no eligible push subscription, changes are discovered on subsequent fetches. Background processing uses the last eligible nearby list and refreshes only the affected row. It cannot guarantee immediate changes while offline, force-stopped, throttled, or when iOS withholds execution. An old reminder can fire before reconciliation. APNs may display an already queued alert before the app can filter it. Navigation waits for onboarding and the existing location gate.

## File inventory

New files
- backend/timingEvent.ts, src/hooks/useTimingAlerts.ts, src/services/timingAlerts.ts
- firebase.json, ios/ChatMosqueFinder/Push.entitlements
- __tests__/timingAlerts.test.ts, TIMING_ALERTS.md

Modified files
- index.js, jest.setup.js, package.json, package-lock.json, .gitignore
- src/api/apiEndpoints.ts, src/api/mosqueApis/mosqueApis.ts
- src/screens/MosqueDetailsScreen.tsx, src/screens/ProfileScreen.tsx
- src/services/notificationInbox.ts, src/store/AppContext.tsx, src/types/index.ts
- android/build.gradle, android/app/build.gradle
- ios/Podfile, ios/Podfile.lock, ios/ChatMosqueFinder.xcodeproj/project.pbxproj
- ios/ChatMosqueFinder/AppDelegate.swift, ios/ChatMosqueFinder/Info.plist, ios/ChatMosqueFinder/PrivacyInfo.xcprivacy
