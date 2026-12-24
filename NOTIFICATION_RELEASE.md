# Notification release checks

## Android upload signing

Set these values in `~/.gradle/gradle.properties` as `NAME=value` for Android Studio, or set environment variables (which take precedence) in a secure local shell or CI secret store before running `./gradlew :app:bundleRelease` from `android/`. Use the existing upload key for an existing Play listing.

- `MOSQUE_UPLOAD_STORE_FILE` — absolute path to the private keystore outside the repository
- `MOSQUE_UPLOAD_STORE_PASSWORD`
- `MOSQUE_UPLOAD_KEY_ALIAS`
- `MOSQUE_UPLOAD_KEY_PASSWORD`

With missing credentials, release builds fail before packaging. For local testing only (never for Play Store upload), you can opt into debug signing with `./gradlew assembleRelease -PallowDebugSignedRelease=true`. Verify the AAB using `jarsigner -verify` and confirm its signer matches the upload certificate in Play Console. Keep the keystore and passwords out of Git. See [Android app signing](https://developer.android.com/studio/publish/app-signing).

## Store review

- Document how to enable Notifications, Jamaat reminders and optional Travel detection under Profile. Provide a working review account if required and a location with current mosque timings.
- Play Console — complete the [background location review](https://support.google.com/googleplay/android-developer/answer/9799150) and [foreground service declarations](https://support.google.com/googleplay/android-developer/answer/13392821) for location and media playback. Demonstrate disclosure, consent, travel pause, reminder playback and stopping. Confirm the submitted use cases qualify. If background access is ineligible, remove it and revise travel behavior before submission.
- App Store Connect — explain background location use during optional travel monitoring. Confirm the distribution profile matches the capabilities in the archive. Check the [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/).
- Check both privacy disclosures and the public privacy policy against actual location transmission, retention and third-party SDK behavior.

## Physical device checks before submission

1. Fresh install with notifications off. Verify no notification prompt until opt-in. Deny permission and confirm the app still works and the master preference can be turned off.
2. With reminders enabled, schedule a real Jamaat reminder. Disable notifications before it fires. Close and reopen the app, reboot Android and wait past the scheduled time. Verify no alert. Previously delivered notifications may remain visible.
3. Android — test with and without exact alarm access. Exercise all sound and vibration combinations and check system channel overrides. Verify no duplicate on permission changes. Disable during playback and verify the alarm stops.
4. iPhone — verify sound off and 5, 15 and 29 second sounds. Check silent mode and Focus. Verify vibration and unsupported critical alert controls are absent.
5. Enable travel detection with informed consent. Check background pause, arrival and turning the master switch off while travelling. Verify the travel service stops.
