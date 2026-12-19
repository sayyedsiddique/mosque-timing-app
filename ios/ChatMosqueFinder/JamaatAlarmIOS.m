#import <React/RCTBridgeModule.h>
#import <UserNotifications/UserNotifications.h>

@interface JamaatAlarmIOS : NSObject <RCTBridgeModule>
@end

@implementation JamaatAlarmIOS
RCT_EXPORT_MODULE()

+ (BOOL)requiresMainQueueSetup { return NO; }

RCT_EXPORT_METHOD(getCapabilities:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
{
  [[UNUserNotificationCenter currentNotificationCenter]
      getNotificationSettingsWithCompletionHandler:^(UNNotificationSettings *settings) {
        BOOL authorized =
            settings.authorizationStatus == UNAuthorizationStatusAuthorized ||
            settings.authorizationStatus == UNAuthorizationStatusProvisional ||
            settings.authorizationStatus == UNAuthorizationStatusEphemeral;
        BOOL soundEnabled = settings.soundSetting == UNNotificationSettingEnabled;
        BOOL timeSensitiveSupported = NO;
        BOOL timeSensitiveEnabled = NO;
        if (@available(iOS 15.0, *)) {
          timeSensitiveSupported = settings.timeSensitiveSetting != UNNotificationSettingNotSupported;
          timeSensitiveEnabled = settings.timeSensitiveSetting == UNNotificationSettingEnabled;
        }
        BOOL criticalAlertSupported =
            settings.criticalAlertSetting != UNNotificationSettingNotSupported;
        BOOL criticalAlertAuthorized =
            settings.criticalAlertSetting == UNNotificationSettingEnabled;

        resolve(@{
          @"notificationsEnabled": @(authorized),
          @"soundEnabled": @(soundEnabled),
          @"timeSensitiveSupported": @(timeSensitiveSupported),
          @"timeSensitiveEnabled": @(timeSensitiveEnabled),
          @"criticalAlertSupported": @(criticalAlertSupported),
          @"criticalAlertAuthorized": @(criticalAlertAuthorized),
        });
      }];
}

RCT_EXPORT_METHOD(requestCriticalAlertPermission:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
{
  UNUserNotificationCenter *center = [UNUserNotificationCenter currentNotificationCenter];
  [center getNotificationSettingsWithCompletionHandler:^(UNNotificationSettings *settings) {
    if (settings.criticalAlertSetting == UNNotificationSettingNotSupported) {
      resolve(@{
        @"supported": @NO,
        @"granted": @NO,
      });
      return;
    }
    UNAuthorizationOptions options =
        UNAuthorizationOptionAlert | UNAuthorizationOptionSound | UNAuthorizationOptionBadge |
        UNAuthorizationOptionCriticalAlert;
    [center requestAuthorizationWithOptions:options
                          completionHandler:^(BOOL granted, NSError * _Nullable error) {
      if (error) {
        reject(@"CRITICAL_ALERT_ERROR", error.localizedDescription, error);
        return;
      }
      [center getNotificationSettingsWithCompletionHandler:^(UNNotificationSettings *updated) {
        resolve(@{
          @"supported": @(updated.criticalAlertSetting != UNNotificationSettingNotSupported),
          @"granted": @(updated.criticalAlertSetting == UNNotificationSettingEnabled),
        });
      }];
    }];
  }];
}

@end
