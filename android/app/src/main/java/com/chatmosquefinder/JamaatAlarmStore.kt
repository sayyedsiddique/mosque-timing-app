package com.chatmosquefinder

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

data class JamaatAlarmConfig(
  val masterEnabled: Boolean = true,
  val reminderEnabled: Boolean = true,
  val soundEnabled: Boolean = true,
  val vibrationEnabled: Boolean = true,
  val silentModeAlarmEnabled: Boolean = false,
  val durationSeconds: Int = 30,
  val leadMinutes: Int = 10,
)

data class ScheduledJamaatAlarm(
  val id: String,
  val mosqueId: String,
  val mosqueName: String,
  val prayer: String,
  val timestamp: Long,
  val leadMinutes: Int,
  val title: String,
  val body: String,
  val jamaatTime: String,
  val isTest: Boolean = false,
) {
  fun toJson(): JSONObject = JSONObject().apply {
    put("id", id)
    put("mosqueId", mosqueId)
    put("mosqueName", mosqueName)
    put("prayer", prayer)
    put("timestamp", timestamp)
    put("leadMinutes", leadMinutes)
    put("title", title)
    put("body", body)
    put("jamaatTime", jamaatTime)
    put("isTest", isTest)
  }

  companion object {
    fun fromJson(obj: JSONObject): ScheduledJamaatAlarm? {
      val id = obj.optString("id", "")
      val timestamp = obj.optLong("timestamp", 0L)
      if (id.isEmpty() || timestamp <= 0L) return null
      return ScheduledJamaatAlarm(
        id = id,
        mosqueId = obj.optString("mosqueId", ""),
        mosqueName = obj.optString("mosqueName", ""),
        prayer = obj.optString("prayer", "Jamaat"),
        timestamp = timestamp,
        leadMinutes = obj.optInt("leadMinutes", 10).coerceIn(5, 15),
        title = obj.optString("title", "Jamaat Reminder"),
        body = obj.optString("body", ""),
        jamaatTime = obj.optString("jamaatTime", ""),
        isTest = obj.optBoolean("isTest", false),
      )
    }
  }
}

object JamaatAlarmStore {
  private const val PREFS_NAME = "jamaat_alarm_prefs"
  private const val KEY_MASTER_ENABLED = "master_enabled"
  private const val KEY_REMINDER_ENABLED = "reminder_enabled"
  private const val KEY_SOUND_ENABLED = "sound_enabled"
  private const val KEY_VIBRATION_ENABLED = "vibration_enabled"
  private const val KEY_SILENT_MODE_ALARM = "silent_mode_alarm_enabled"
  private const val KEY_DURATION_SECONDS = "duration_seconds"
  private const val KEY_LEAD_MINUTES = "lead_minutes"
  private const val KEY_SCHEDULED_ALARMS = "scheduled_alarms"
  private const val KEY_DELIVERED_REMINDERS = "delivered_reminders"
  private const val KEY_ACTIVE_REMINDER_ID = "active_reminder_id"
  private const val KEY_ACTIVE_MOSQUE_ID = "active_mosque_id"
  private const val KEY_ACTIVE_NOTIFICATION_ID = "active_notification_id"
  private const val MAX_DELIVERED_HISTORY = 50

  private fun prefs(context: Context): SharedPreferences =
    context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  fun saveConfig(context: Context, config: JamaatAlarmConfig) {
    val validDuration = when (config.durationSeconds) {
      5, 15, 30 -> config.durationSeconds
      else -> 30
    }
    val validLead = when (config.leadMinutes) {
      5, 10, 15 -> config.leadMinutes
      else -> 10
    }
    prefs(context).edit()
      .putBoolean(KEY_MASTER_ENABLED, config.masterEnabled)
      .putBoolean(KEY_REMINDER_ENABLED, config.reminderEnabled)
      .putBoolean(KEY_SOUND_ENABLED, config.soundEnabled)
      .putBoolean(KEY_VIBRATION_ENABLED, config.vibrationEnabled)
      .putBoolean(KEY_SILENT_MODE_ALARM, config.silentModeAlarmEnabled)
      .putInt(KEY_DURATION_SECONDS, validDuration)
      .putInt(KEY_LEAD_MINUTES, validLead)
      .apply()
  }

  fun loadConfig(context: Context): JamaatAlarmConfig {
    val p = prefs(context)
    return JamaatAlarmConfig(
      masterEnabled = p.getBoolean(KEY_MASTER_ENABLED, false),
      reminderEnabled = p.getBoolean(KEY_REMINDER_ENABLED, false),
      soundEnabled = p.getBoolean(KEY_SOUND_ENABLED, true),
      vibrationEnabled = p.getBoolean(KEY_VIBRATION_ENABLED, true),
      silentModeAlarmEnabled = p.getBoolean(KEY_SILENT_MODE_ALARM, false),
      durationSeconds = p.getInt(KEY_DURATION_SECONDS, 30),
      leadMinutes = p.getInt(KEY_LEAD_MINUTES, 10),
    )
  }

  fun saveScheduledAlarms(context: Context, alarms: List<ScheduledJamaatAlarm>) {
    val array = JSONArray()
    alarms.forEach { array.put(it.toJson()) }
    prefs(context).edit().putString(KEY_SCHEDULED_ALARMS, array.toString()).apply()
  }

  fun loadScheduledAlarms(context: Context): List<ScheduledJamaatAlarm> {
    val raw = prefs(context).getString(KEY_SCHEDULED_ALARMS, null) ?: return emptyList()
    return try {
      val array = JSONArray(raw)
      buildList {
        for (i in 0 until array.length()) {
          val obj = array.optJSONObject(i) ?: continue
          ScheduledJamaatAlarm.fromJson(obj)?.let { add(it) }
        }
      }
    } catch (_: Exception) {
      emptyList()
    }
  }

  fun setActiveReminder(
    context: Context,
    reminderId: String?,
    mosqueId: String?,
    notificationId: Int = 0,
  ) {
    prefs(context).edit().apply {
      if (reminderId.isNullOrEmpty()) {
        remove(KEY_ACTIVE_REMINDER_ID)
        remove(KEY_ACTIVE_MOSQUE_ID)
        remove(KEY_ACTIVE_NOTIFICATION_ID)
      } else {
        putString(KEY_ACTIVE_REMINDER_ID, reminderId)
        putString(KEY_ACTIVE_MOSQUE_ID, mosqueId ?: "")
        putInt(KEY_ACTIVE_NOTIFICATION_ID, notificationId)
      }
    }.apply()
  }

  fun getActiveReminderId(context: Context): String? =
    prefs(context).getString(KEY_ACTIVE_REMINDER_ID, null)

  fun getActiveMosqueId(context: Context): String? =
    prefs(context).getString(KEY_ACTIVE_MOSQUE_ID, null)

  fun getActiveNotificationId(context: Context): Int =
    prefs(context).getInt(KEY_ACTIVE_NOTIFICATION_ID, 0)

  fun recordDelivered(context: Context, alarm: ScheduledJamaatAlarm) {
    if (alarm.isTest) return
    val p = prefs(context)
    val existing = try {
      JSONArray(p.getString(KEY_DELIVERED_REMINDERS, "[]"))
    } catch (_: Exception) {
      JSONArray()
    }
    for (i in 0 until existing.length()) {
      if (existing.optJSONObject(i)?.optString("id") == alarm.id) return
    }
    val next = JSONArray()
    val start = maxOf(0, existing.length() - (MAX_DELIVERED_HISTORY - 1))
    for (i in start until existing.length()) {
      existing.optJSONObject(i)?.let { next.put(it) }
    }
    next.put(
      JSONObject().apply {
        put("id", alarm.id)
        put("title", alarm.title)
        put("body", alarm.body)
        put("timestamp", alarm.timestamp)
        put("mosqueId", alarm.mosqueId)
      }
    )
    p.edit().putString(KEY_DELIVERED_REMINDERS, next.toString()).apply()
  }

  fun drainDelivered(context: Context): List<JSONObject> {
    val p = prefs(context)
    val raw = p.getString(KEY_DELIVERED_REMINDERS, null) ?: return emptyList()
    p.edit().remove(KEY_DELIVERED_REMINDERS).apply()
    return try {
      val array = JSONArray(raw)
      buildList {
        for (i in 0 until array.length()) {
          array.optJSONObject(i)?.let { add(it) }
        }
      }
    } catch (_: Exception) {
      emptyList()
    }
  }
}
