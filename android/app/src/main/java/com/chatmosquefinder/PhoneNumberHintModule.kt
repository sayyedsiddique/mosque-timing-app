package com.chatmosquefinder

import android.app.Activity
import android.content.Intent
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.google.android.gms.auth.api.identity.GetPhoneNumberHintIntentRequest
import com.google.android.gms.auth.api.identity.Identity

class PhoneNumberHintModule(private val context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {

  private var pending: Promise? = null
  private val activityListener = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != REQUEST_CODE) return
      val promise = pending ?: return
      pending = null
      if (resultCode != Activity.RESULT_OK || data == null) {
        promise.resolve(null)
        return
      }
      try {
        promise.resolve(Identity.getSignInClient(activity).getPhoneNumberFromIntent(data))
      } catch (error: Exception) {
        promise.reject("PHONE_HINT_UNAVAILABLE", "Phone number hint is unavailable")
      }
    }
  }

  override fun getName() = "PhoneNumberHint"

  override fun initialize() {
    super.initialize()
    context.addActivityEventListener(activityListener)
  }

  override fun invalidate() {
    context.removeActivityEventListener(activityListener)
    UiThreadUtil.runOnUiThread {
      pending?.resolve(null)
      pending = null
    }
    super.invalidate()
  }

  @ReactMethod
  fun selectNumber(promise: Promise) {
    UiThreadUtil.runOnUiThread {
      val activity = context.currentActivity
      if (activity == null || pending != null) {
        promise.reject("PHONE_HINT_UNAVAILABLE", "Phone number hint is unavailable")
        return@runOnUiThread
      }
      pending = promise
      try {
        val request = GetPhoneNumberHintIntentRequest.builder().build()
        Identity.getSignInClient(activity).getPhoneNumberHintIntent(request)
          .addOnSuccessListener { result ->
            if (pending === promise) {
              try {
                activity.startIntentSenderForResult(result.intentSender, REQUEST_CODE, null, 0, 0, 0)
              } catch (error: Exception) {
                rejectPending(promise)
              }
            }
          }
          .addOnFailureListener { rejectPending(promise) }
      } catch (error: Exception) {
        rejectPending(promise)
      }
    }
  }

  private fun rejectPending(promise: Promise) {
    if (pending !== promise) return
    pending = null
    promise.reject("PHONE_HINT_UNAVAILABLE", "Phone number hint is unavailable")
  }

  private companion object {
    const val REQUEST_CODE = 4182
  }
}
