package com.chatmosquefinder

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap

class JamaatAlarmModule(private val context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {

  override fun getName() = "JamaatAlarm"

  @ReactMethod
  fun syncSettings(settings: ReadableMap, promise: Promise) {
    try {
      val config = JamaatAlarmConfig(
        masterEnabled = if (settings.hasKey("masterEnabled")) settings.getBoolean("masterEnabled") else true,
        reminderEnabled = if (settings.hasKey("reminderEnabled")) settings.getBoolean("reminderEnabled") else true,
        soundEnabled = if (settings.hasKey("soundEnabled")) settings.getBoolean("soundEnabled") else true,
        vibrationEnabled = if (settings.hasKey("vibrationEnabled")) settings.getBoolean("vibrationEnabled") else true,
        silentModeAlarmEnabled = if (settings.hasKey("silentModeAlarmEnabled")) settings.getBoolean("silentModeAlarmEnabled") else false,
        durationSeconds = if (settings.hasKey("durationSeconds")) settings.getInt("durationSeconds") else 30,
        leadMinutes = if (settings.hasKey("leadMinutes")) settings.getInt("leadMinutes") else 10,
      )
      JamaatAlarmStore.saveConfig(context, config)
      if (config.masterEnabled && config.reminderEnabled && !JamaatAlarmScheduler.canScheduleExactAlarms(context)) {
        JamaatAlarmScheduler.ensureFallbackChannel(context, config)
      }
      if (!config.masterEnabled || !config.reminderEnabled) {
        JamaatAlarmScheduler.cancelAllAlarms(context)
      }
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("JAMAAT_SYNC_SETTINGS_FAILED", error)
    }
  }

  @ReactMethod
  fun scheduleReminders(reminders: ReadableArray, promise: Promise) {
    try {
      val items = buildList {
        for (i in 0 until reminders.size()) {
          val map = reminders.getMap(i) ?: continue
          val id = map.getString("id") ?: continue
          val timestamp = map.getDouble("timestamp").toLong()
          add(
            ScheduledJamaatAlarm(
              id = id,
              mosqueId = map.getString("mosqueId") ?: "",
              mosqueName = map.getString("mosqueName") ?: "",
              prayer = map.getString("prayer") ?: "Jamaat",
              timestamp = timestamp,
              leadMinutes = if (map.hasKey("leadMinutes")) map.getInt("leadMinutes") else 10,
              title = map.getString("title") ?: "Jamaat Reminder",
              body = map.getString("body") ?: "",
              jamaatTime = map.getString("jamaatTime") ?: "",
              isTest = false,
            )
          )
        }
      }
      val result = JamaatAlarmScheduler.reconcileAlarms(context, items)
      promise.resolve(
        Arguments.createMap().apply {
          putInt("scheduledCount", result.scheduledCount)
          putBoolean("usedExactAlarm", result.usedExactAlarm)
          putBoolean("canScheduleExactAlarms", result.canScheduleExactAlarms)
        }
      )
    } catch (error: Exception) {
      promise.reject("JAMAAT_SCHEDULE_FAILED", error)
    }
  }

  @ReactMethod
  fun cancelAllReminders(promise: Promise) {
    try {
      JamaatAlarmScheduler.cancelAllAlarms(context)
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("JAMAAT_CANCEL_ALL_FAILED", error)
    }
  }

  @ReactMethod
  fun cancelMosqueReminders(mosqueId: String, promise: Promise) {
    try {
      JamaatAlarmScheduler.cancelMosqueAlarms(context, mosqueId)
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("JAMAAT_CANCEL_MOSQUE_FAILED", error)
    }
  }

  @ReactMethod
  fun stopActiveReminder(promise: Promise) {
    try {
      JamaatAlarmService.stop(context, dismissNotification = true)
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("JAMAAT_STOP_FAILED", error)
    }
  }

  @ReactMethod
  fun scheduleTestReminder(payload: ReadableMap, promise: Promise) {
    try {
      val now = System.currentTimeMillis()
      val delayMs = if (payload.hasKey("delayMs")) payload.getDouble("delayMs").toLong() else 10_000L
      val id = if (payload.hasKey("id")) payload.getString("id") ?: "jamaat-test:$now" else "jamaat-test:$now"
      val alarm = ScheduledJamaatAlarm(
        id = id,
        mosqueId = payload.getString("mosqueId") ?: "",
        mosqueName = payload.getString("mosqueName") ?: "Test Masjid",
        prayer = payload.getString("prayer") ?: "Test",
        timestamp = now + delayMs.coerceAtLeast(1_000L),
        leadMinutes = if (payload.hasKey("leadMinutes")) payload.getInt("leadMinutes") else 10,
        title = payload.getString("title") ?: "Test Jamaat Reminder",
        body = payload.getString("body") ?: "This is a test reminder. Tap Stop Reminder to stop.",
        jamaatTime = payload.getString("jamaatTime") ?: "",
        isTest = true,
      )
      val result = JamaatAlarmScheduler.scheduleTestAlarm(context, alarm)
      promise.resolve(
        Arguments.createMap().apply {
          putString("id", alarm.id)
          putDouble("timestamp", alarm.timestamp.toDouble())
          putBoolean("usedExactAlarm", result.usedExactAlarm)
          putBoolean("canScheduleExactAlarms", result.canScheduleExactAlarms)
        }
      )
    } catch (error: Exception) {
      promise.reject("JAMAAT_TEST_SCHEDULE_FAILED", error)
    }
  }

  @ReactMethod
  fun getCapabilities(promise: Promise) {
    try {
      val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
      val notificationManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      val powerManager = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
      val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
      }

      val dndFilter = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && notificationManager != null) {
        notificationManager.currentInterruptionFilter
      } else {
        NotificationManager.INTERRUPTION_FILTER_ALL
      }
      val alarmVolume = audioManager?.getStreamVolume(AudioManager.STREAM_ALARM) ?: 0
      val maxAlarmVolume = audioManager?.getStreamMaxVolume(AudioManager.STREAM_ALARM) ?: 0
      val ringerMode = audioManager?.ringerMode ?: AudioManager.RINGER_MODE_NORMAL
      val ignoringBattery = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && powerManager != null) {
        powerManager.isIgnoringBatteryOptimizations(context.packageName)
      } else {
        true
      }

      JamaatAlarmScheduler.ensureChannels(context)
      promise.resolve(
        Arguments.createMap().apply {
          putBoolean("canScheduleExactAlarms", JamaatAlarmScheduler.canScheduleExactAlarms(context))
          putBoolean("hasVibrator", vibrator?.hasVibrator() == true)
          putBoolean("notificationsEnabled", JamaatAlarmScheduler.areNotificationsEnabled(context))
          putInt("alarmVolume", alarmVolume)
          putInt("maxAlarmVolume", maxAlarmVolume)
          putInt("ringerMode", ringerMode) // 0=silent, 1=vibrate, 2=normal
          putInt("dndFilter", dndFilter)   // 1=all, 2=priority, 3=none, 4=alarms
          putBoolean("channelBlocked", JamaatAlarmScheduler.isChannelBlocked(context, JamaatAlarmScheduler.CHANNEL_STANDARD))
          putBoolean("alarmChannelBlocked", JamaatAlarmScheduler.isChannelBlocked(context, JamaatAlarmScheduler.CHANNEL_ALARM))
          putBoolean("batteryOptimizationIgnored", ignoringBattery)
          putBoolean("hasActiveReminder", !JamaatAlarmStore.getActiveReminderId(context).isNullOrEmpty())
        }
      )
    } catch (error: Exception) {
      promise.reject("JAMAAT_CAPABILITIES_FAILED", error)
    }
  }

  @ReactMethod
  fun getDeliveredReminders(promise: Promise) {
    try {
      val items = JamaatAlarmStore.drainDelivered(context)
      val array = Arguments.createArray()
      items.forEach { obj ->
        array.pushMap(
          Arguments.createMap().apply {
            putString("id", obj.optString("id", ""))
            putString("title", obj.optString("title", ""))
            putString("body", obj.optString("body", ""))
            putDouble("timestamp", obj.optLong("timestamp", 0L).toDouble())
            putString("mosqueId", obj.optString("mosqueId", ""))
          }
        )
      }
      promise.resolve(array)
    } catch (error: Exception) {
      promise.reject("JAMAAT_DELIVERED_FAILED", error)
    }
  }

  @ReactMethod
  fun openExactAlarmSettings(promise: Promise) {
    try {
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
          data = Uri.parse("package:${context.packageName}")
        }
      } else {
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
          data = Uri.parse("package:${context.packageName}")
        }
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("JAMAAT_ALARM_SETTINGS_FAILED", error)
    }
  }

  @ReactMethod
  fun openBatteryOptimizationSettings(promise: Promise) {
    try {
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
      } else {
        Intent(Settings.ACTION_SETTINGS)
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("JAMAAT_BATTERY_SETTINGS_FAILED", error)
    }
  }
}
