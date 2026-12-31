This is a new [**React Native**](https://reactnative.dev) project, bootstrapped using [`@react-native-community/cli`](https://github.com/react-native-community/cli).

# Getting Started

> **Note**: Make sure you have completed the [Set Up Your Environment](https://reactnative.dev/docs/set-up-your-environment) guide before proceeding.

## Step 1: Start Metro

First, you will need to run **Metro**, the JavaScript build tool for React Native.

To start the Metro dev server, run the following command from the root of your React Native project:

```sh
# Using npm
npm start

# OR using Yarn
yarn start
```

## Step 2: Build and run your app

With Metro running, open a new terminal window/pane from the root of your React Native project, and use one of the following commands to build and run your Android or iOS app:

### Android

```sh
# Using npm
npm run android

# OR using Yarn
yarn android
```

### iOS

For iOS, remember to install CocoaPods dependencies (this only needs to be run on first clone or after updating native deps).

The first time you create a new project, run the Ruby bundler to install CocoaPods itself:

```sh
bundle install
```

Then, and every time you update your native dependencies, run:

```sh
bundle exec pod install
```

For more information, please visit [CocoaPods Getting Started guide](https://guides.cocoapods.org/using/getting-started.html).

```sh
# Using npm
npm run ios

# OR using Yarn
yarn ios
```

If everything is set up correctly, you should see your new app running in the Android Emulator, iOS Simulator, or your connected device.

This is one way to run your app — you can also build it directly from Android Studio or Xcode.

## Step 3: Modify your app

Now that you have successfully run the app, let's make changes!

Open `App.tsx` in your text editor of choice and make some changes. When you save, your app will automatically update and reflect these changes — this is powered by [Fast Refresh](https://reactnative.dev/docs/fast-refresh).

When you want to forcefully reload, for example to reset the state of your app, you can perform a full reload:

- **Android**: Press the <kbd>R</kbd> key twice or select **"Reload"** from the **Dev Menu**, accessed via <kbd>Ctrl</kbd> + <kbd>M</kbd> (Windows/Linux) or <kbd>Cmd ⌘</kbd> + <kbd>M</kbd> (macOS).
- **iOS**: Press <kbd>R</kbd> in iOS Simulator.

## Congratulations! :tada:

You've successfully run and modified your React Native App. :partying_face:

### Now what?

- If you want to add this new React Native code to an existing application, check out the [Integration guide](https://reactnative.dev/docs/integration-with-existing-apps).
- If you're curious to learn more about React Native, check out the [docs](https://reactnative.dev/docs/getting-started).

# Troubleshooting

If you're having issues getting the above steps to work, see the [Troubleshooting](https://reactnative.dev/docs/troubleshooting) page.

# Learn More

To learn more about React Native, take a look at the following resources:

- [React Native Website](https://reactnative.dev) - learn more about React Native.
- [Getting Started](https://reactnative.dev/docs/environment-setup) - an **overview** of React Native and how setup your environment.
- [Learn the Basics](https://reactnative.dev/docs/getting-started) - a **guided tour** of the React Native **basics**.
- [Blog](https://reactnative.dev/blog) - read the latest official React Native **Blog** posts.
- [`@facebook/react-native`](https://github.com/facebook/react-native) - the Open Source; GitHub **repository** for React Native.
# mosque-timing-app

## In-app driving routes

The navigation icon beside the distance on Mosque Details opens a Google map
with the selected mosque and the starting location already held by the app.
The route panel uses driving distance and estimated duration returned by Google
Routes API. **Open in Google Maps** hands off driving directions using the same
start and destination, including when the in-app route endpoint is unavailable.

1. In a billing-enabled Google Cloud project, enable Maps SDK for Android,
   Maps SDK for iOS, and Routes API. Use a separate key for each API.
2. Add `GOOGLE_MAPS_ANDROID_API_KEY` and `GOOGLE_MAPS_IOS_API_KEY` to the
   app's local `.env`. Restrict the Android key to Maps SDK for Android,
   application ID `com.salahlink.app`, and the SHA-1 of each signing
   certificate you use. Restrict the iOS key to Maps SDK for iOS and the
   target bundle identifier. Rebuild the Android and iOS apps after changing keys.
3. Install npm dependencies with `npm ci --legacy-peer-deps`. Run
   `bundle exec pod install` from `ios` to install the Google provider and
   open `ios/SalahLink.xcworkspace` to build for iOS. Android loads
   the SDK key through the existing dotenv Gradle configuration.

### Backend endpoint

The mobile app sends `POST /mosques/route` through its existing API client
`NODE_API_BASE_URL`, and `API_BEARER_TOKEN` (without the Bearer prefix). The Node backend is maintained outside this checkout.
Copy [the route handler](backend/drivingRoute.cjs) into that backend and mount it
after its JSON parsing, authentication, and rate-limiting middleware.

```js
const drivingRoute = require('./drivingRoute.cjs');
app.post('/mosques/route', drivingRoute);
```

Use [the backend environment template](backend/.env.example) to set
`GOOGLE_ROUTES_API_KEY` in your Node server's environment or deployment secret
store. The mobile `.env` holds the Android and iOS Maps SDK keys. The Node server
reads its own Routes key, and nearby-mosque discovery works independently of it.
Restrict the server key to Routes API and the server's egress IPs where available. The handler accepts
`{ origin: { latitude, longitude }, destination: { latitude, longitude } }`,
calls Google's Compute Routes with `DRIVE`, and returns
`{ route: { distanceMeters, duration, encodedPolyline } }`. A successful response
with no route returns `{ route: null }`. Deploy this endpoint to the backend
configured in the mobile app before testing the live flow.

### Device verification

On Android and iOS, grant the existing location permission, open a nearby mosque
from Home or Favorites, and tap the navigation icon. Verify both markers, the
route and its camera framing, the mosque name and address, the driving distance
and ETA, and the header back button. Open the route while offline, restore
connectivity, and tap **Retry route**. In staging, also verify the messages for
missing coordinates, an empty route response, and a backend failure.
