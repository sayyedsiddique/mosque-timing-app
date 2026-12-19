package com.chatmosquefinder

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

class GoogleMapsPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(JourneyModule(context), GoogleMapsModule(context), ReverseGeocoderModule(context), PhoneNumberHintModule(context), JamaatAlarmModule(context))

  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}

class GoogleMapsModule(private val context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {

  override fun getName() = "GoogleMaps"

  @ReactMethod
  fun openDirections(latitude: Double, longitude: Double, promise: Promise) {
    val uri = Uri.parse("https://www.google.com/maps/dir/").buildUpon()
      .appendQueryParameter("api", "1")
      .appendQueryParameter("destination", "$latitude,$longitude")
      .build()
    val intent = Intent(Intent.ACTION_VIEW, uri)
      .setPackage("com.google.android.apps.maps")
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    try {
      if (intent.resolveActivity(context.packageManager) == null) {
        promise.resolve(false)
        return
      }
      context.startActivity(intent)
      promise.resolve(true)
    } catch (_: ActivityNotFoundException) {
      promise.resolve(false)
    } catch (error: Exception) {
      promise.reject("GOOGLE_MAPS_OPEN_FAILED", error)
    }
  }
}
