package com.chatmosquefinder

import android.location.Address
import android.location.Geocoder
import android.os.Build
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.Locale

class ReverseGeocoderModule(private val context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {

  override fun getName() = "ReverseGeocoder"

  @ReactMethod
  fun lookup(latitude: Double, longitude: Double, language: String, promise: Promise) {
    try {
      if (!Geocoder.isPresent()) {
        promise.resolve(null)
        return
      }

      val geocoder = Geocoder(context, Locale.forLanguageTag(language))
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        geocoder.getFromLocation(latitude, longitude, 1, object : Geocoder.GeocodeListener {
          override fun onGeocode(addresses: MutableList<Address>) {
            promise.resolve(formatAddress(addresses.firstOrNull()))
          }

          override fun onError(errorMessage: String?) {
            promise.reject("REVERSE_GEOCODING_FAILED", errorMessage)
          }
        })
      } else {
        // React Native invokes bridge methods off the UI thread.
        @Suppress("DEPRECATION")
        val address = geocoder.getFromLocation(latitude, longitude, 1)?.firstOrNull()
        promise.resolve(formatAddress(address))
      }
    } catch (error: Exception) {
      promise.reject("REVERSE_GEOCODING_FAILED", error)
    }
  }

  private fun formatAddress(address: Address?): String? {
    if (address == null) return null

    val lines = (0..address.maxAddressLineIndex).mapNotNull(address::getAddressLine)
    return lines.joinToString(", ").ifBlank {
      listOfNotNull(address.subLocality, address.locality, address.adminArea, address.countryName)
        .filter { it.isNotBlank() }
        .distinct()
        .joinToString(", ")
    }.takeIf { it.isNotBlank() }
  }
}
