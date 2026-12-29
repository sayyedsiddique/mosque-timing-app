#import <CoreLocation/CoreLocation.h>
#import <React/RCTEventEmitter.h>

static NSString *const JourneyRegion = @"jamaat-area";

@interface JourneyLocation : RCTEventEmitter <CLLocationManagerDelegate>
@property(nonatomic, strong) CLLocationManager *manager;
@property(nonatomic) NSTimeInterval interval;
@property(nonatomic) NSTimeInterval lastFix;
@property(nonatomic, strong) CLCircularRegion *circle;
@end

@implementation JourneyLocation
RCT_EXPORT_MODULE()
+ (BOOL)requiresMainQueueSetup { return YES; }
- (dispatch_queue_t)methodQueue { return dispatch_get_main_queue(); }
- (NSArray<NSString *> *)supportedEvents { return @[@"JourneyFix"]; }

RCT_EXPORT_METHOD(start:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  if (!self.manager) {
    self.manager = [CLLocationManager new];
    if (@available(iOS 14.0, *)) {
      if (self.manager.accuracyAuthorization != CLAccuracyAuthorizationFullAccuracy) {
        self.manager = nil;
        reject(@"JOURNEY_PERMISSION", @"Precise location required", nil);
        return;
      }
    }
    self.manager.delegate = self;
    self.manager.desiredAccuracy = kCLLocationAccuracyHundredMeters;
    self.interval = 10;
    self.lastFix = 0;
    [self.manager requestAlwaysAuthorization];
    self.manager.allowsBackgroundLocationUpdates = YES;
    self.manager.showsBackgroundLocationIndicator = YES;
    self.manager.pausesLocationUpdatesAutomatically = NO;
  }
  [self.manager startUpdatingLocation];
  resolve(nil);
}

- (void)registerCircle
{
  if (self.circle && [CLLocationManager isMonitoringAvailableForClass:CLCircularRegion.class]) {
    [self.manager startMonitoringForRegion:self.circle];
  }
}

RCT_EXPORT_METHOD(setFence:(NSDictionary *)options)
{
  if (!self.manager) return;
  self.interval = [options[@"intervalSeconds"] doubleValue];
  self.manager.desiredAccuracy = [options[@"checkingStop"] boolValue]
    ? kCLLocationAccuracyNearestTenMeters : kCLLocationAccuracyHundredMeters;
  CLLocationCoordinate2D center = CLLocationCoordinate2DMake(
    [options[@"latitude"] doubleValue], [options[@"longitude"] doubleValue]);
  CLLocationDistance radius = MIN([options[@"radiusMeters"] doubleValue],
                                  self.manager.maximumRegionMonitoringDistance);
  if (radius <= 0) return;
  self.circle = [[CLCircularRegion alloc] initWithCenter:center radius:radius identifier:JourneyRegion];
  self.circle.notifyOnEntry = NO;
  self.circle.notifyOnExit = YES;
  [self registerCircle];
}

- (void)locationManagerDidChangeAuthorization:(CLLocationManager *)manager
{
  if (manager.authorizationStatus == kCLAuthorizationStatusAuthorizedAlways) [self registerCircle];
}

- (void)locationManager:(CLLocationManager *)manager didExitRegion:(CLRegion *)region
{
  if ([region.identifier isEqualToString:JourneyRegion]) self.lastFix = 0;
}

RCT_EXPORT_METHOD(stop)
{
  for (CLRegion *region in self.manager.monitoredRegions) {
    if ([region.identifier isEqualToString:JourneyRegion]) [self.manager stopMonitoringForRegion:region];
  }
  self.circle = nil;
  [self.manager stopUpdatingLocation];
  self.manager.delegate = nil;
  self.manager = nil;
}

- (void)stopObserving { [self stop]; }

- (void)locationManager:(CLLocationManager *)manager didUpdateLocations:(NSArray<CLLocation *> *)locations
{
  CLLocation *fix = locations.lastObject;
  if (!fix || manager != self.manager || fix.horizontalAccuracy < 0 ||
      fabs(fix.timestamp.timeIntervalSinceNow) > 60) return;
  NSTimeInterval now = fix.timestamp.timeIntervalSince1970;
  if (now - self.lastFix < self.interval) return;
  self.lastFix = now;
  [self sendEventWithName:@"JourneyFix" body:@{
    @"latitude": @(fix.coordinate.latitude), @"longitude": @(fix.coordinate.longitude),
    @"timestamp": @(fix.timestamp.timeIntervalSince1970 * 1000),
    @"accuracy": @(fix.horizontalAccuracy), @"speed": @(fix.speed)
  }];
}
@end

@interface SalahLocationPermission : NSObject <RCTBridgeModule>
@end

@implementation SalahLocationPermission
RCT_EXPORT_MODULE()
- (dispatch_queue_t)methodQueue { return dispatch_get_main_queue(); }

RCT_EXPORT_METHOD(foregroundPermission:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  CLLocationManager *manager = [CLLocationManager new];
  switch (manager.authorizationStatus) {
    case kCLAuthorizationStatusAuthorizedAlways:
    case kCLAuthorizationStatusAuthorizedWhenInUse:
      resolve(@"granted");
      break;
    case kCLAuthorizationStatusNotDetermined:
      resolve(@"undetermined");
      break;
    default:
      resolve(@"denied");
  }
}
@end
