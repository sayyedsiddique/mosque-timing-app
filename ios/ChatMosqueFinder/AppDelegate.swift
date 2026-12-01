import GoogleMaps
import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    if let key = RNCConfig.env(for: "GOOGLE_MAPS_IOS_API_KEY"), !key.isEmpty {
      GMSServices.provideAPIKey(key)
    }
    return true
  }
}
