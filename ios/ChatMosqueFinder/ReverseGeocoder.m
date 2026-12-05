#import <Contacts/Contacts.h>
#import <CoreLocation/CoreLocation.h>
#import <React/RCTBridgeModule.h>

@interface ReverseGeocoder : NSObject <RCTBridgeModule>
@end

@implementation ReverseGeocoder

RCT_EXPORT_MODULE()

RCT_EXPORT_METHOD(lookup:(double)latitude
                  longitude:(double)longitude
                  language:(NSString *)language
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    CLGeocoder *geocoder = [CLGeocoder new];
    CLLocation *location = [[CLLocation alloc] initWithLatitude:latitude longitude:longitude];
    NSLocale *locale = [[NSLocale alloc] initWithLocaleIdentifier:language];

    [geocoder reverseGeocodeLocation:location preferredLocale:locale
                   completionHandler:^(NSArray<CLPlacemark *> *placemarks, NSError *error) {
      // Keep this geocoder alive until its request completes.
      (void)geocoder;
      if (error) {
        reject(@"REVERSE_GEOCODING_FAILED", error.localizedDescription, error);
        return;
      }

      CLPlacemark *placemark = placemarks.firstObject;
      NSString *address = nil;
      if (placemark.postalAddress) {
        address = [CNPostalAddressFormatter stringFromPostalAddress:placemark.postalAddress
                                                             style:CNPostalAddressFormatterStyleMailingAddress];
      }
      if (address.length == 0) {
        NSMutableOrderedSet<NSString *> *parts = [NSMutableOrderedSet orderedSet];
        for (NSString *part in @[placemark.subLocality ?: @"", placemark.locality ?: @"",
                                 placemark.administrativeArea ?: @"", placemark.country ?: @""]) {
          if (part.length > 0) [parts addObject:part];
        }
        address = [parts.array componentsJoinedByString:@", "];
      }
      resolve(address);
    }];
  });
}

@end
