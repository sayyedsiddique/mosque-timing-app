# Mobile authentication

The mode is read from react-native-config at build time. Rebuild the native app after changing .env.

| AUTH_MODE | Debug | Release |
| --- | --- | --- |
| unset or mock | Local demo | Existing device registration |
| legacy | Existing device registration | Existing device registration |
| real | HTTPS account backend | HTTPS account backend |

## Use the real Google picker with local accounts

Google selection defaults to the native SDK, independently of the backend. In a debug build leave AUTH_MODE unset or set it to mock. Google sees the sign-in request. The app uses the selected profile ID, name, photo and email locally. It does not send the Google ID token to the mock service. This is a development preview without server verification.

- Android requires an Android OAuth client registered in Google Cloud for `com.chatmosquefinder` and the signing certificate. This checkout's debug SHA-1 is `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`. Web client ID is optional for local Android profile selection. Set it for a server ID token.
- iOS requires both the iOS client ID and reversed URL scheme described below.
- To explicitly simulate Google too, set GOOGLE_SIGN_IN_MODE=demo and rebuild the debug app. This setting is ignored by real backend mode. A cancelled picker or setup error does not sign in a demo user.

## Try the local backend

1. Open Profile and tap Sign in / Create Account. Use a test Indian mobile number and an 8–12 digit test PIN. The mock does not send SMS. Never use real credentials.
2. Open Profile > Settings for the account. Link Google with the current PIN before trying the Google button independently. Different Google IDs have separate profiles. In explicit demo mode there is one simulated Google identity.
3. Generate a recovery code in account settings. Log out and use Forgot PIN with the number and code, or the linked Google account. Reset invalidates the code. Sign back in with the new PIN.
4. Save timings and check History. In demo mode final submissions and account history stay local. Other existing features including map searches, OCR image uploads and notifications can still contact their configured services.

## Switch to the backend

All simulated API functions are in src/auth/mockApis.ts and have mock in their name. The single request dispatcher in src/auth/client.ts selects the real transport automatically in real mode. No screen imports a mock API. Mock records and the simulated refresh token use separate Keychain services from real accounts. They are local development fixtures only.

- Set AUTH_MODE=real and NODE_API_BASE_URL to your HTTPS API base. Implement the 11 routes in API_ENDPOINTS.AUTH. Responses are unwrapped JSON per the backend PDF. Login returns user, accessToken, refreshToken and numeric expiresIn. Profile and linking return {user}. Refresh returns both rotated tokens and expiresIn.
- Also support authenticated GET /users/me/history with cursor and limit and PUT /mosques/prayer-times. Derive the owner from the verified session. The account client uses its own bearer header. The legacy API client remains in place for unrelated calls.
- Set GOOGLE_WEB_CLIENT_ID to the server OAuth client ID. Register Android com.chatmosquefinder with the SHA-1 of each signing key including Play signing.
- Register the final iOS bundle ID in Google Cloud. Set GOOGLE_IOS_CLIENT_ID in .env and GOOGLE_REVERSED_CLIENT_ID in the Xcode target for both configurations. Replace the unconfigured placeholder before enabling Google. Run pod install in ios. Keep OAuth client secrets off the device.
- Verify Google ID tokens on the server. Apply throttling, strong PIN hashing and recovery code controls there. Mobile numbers are unverified identifiers. Test legacy migration and resolve Apple login requirements before a public rollout. Switching modes does not transfer device histories.

## Verification

Run npm test -- --runInBand --watchman=false and npx tsc --noEmit. The original suite selects legacy mode. accountFlows.test.tsx exercises the demo backend with a test Keychain.
