import GoogleMaps
import UIKit
import FirebaseCore

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    if Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist") != nil {
      FirebaseApp.configure()
      application.registerForRemoteNotifications()
    }
    if let key = RNCConfig.env(for: "GOOGLE_MAPS_IOS_API_KEY"), !key.isEmpty {
      GMSServices.provideAPIKey(key)
    }
    return true
  }
}
