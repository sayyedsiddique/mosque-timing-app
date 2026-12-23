package com.chatmosquefinder

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import kotlin.math.abs

object JamaatAlarmScheduler {
  private const val TAG = "JamaatAlarmScheduler"
  const val CHANNEL_ALARM = "jamaat-reminders-alarm"
  const val CHANNEL_STANDARD = "jamaat-reminders"
  const val ACTION_TRIGGER = "com.chatmosquefinder.ACTION_JAMAAT_ALARM_TRIGGER"
  const val ACTION_STOP = "com.chatmosquefinder.ACTION_JAMAAT_ALARM_STOP"
  const val ACTION_TEST_TRIGGER = "com.chatmosquefinder.ACTION_JAMAAT_ALARM_TEST_TRIGGER"
  const val EXTRA_ALARM_ID = "alarm_id"
  const val EXTRA_MOSQUE_ID = "mosque_id"
  const val EXTRA_MOSQUE_NAME = "mosque_name"
  const val EXTRA_PRAYER = "prayer"
  const val EXTRA_TIMESTAMP = "timestamp"
  const val EXTRA_LEAD_MINUTES = "lead_minutes"
  const val EXTRA_TITLE = "title"
  const val EXTRA_BODY = "body"
  const val EXTRA_JAMAAT_TIME = "jamaat_time"
  const val EXTRA_IS_TEST = "is_test"
  const val EXTRA_NOTIFICATION_ID = "notification_id"
  private const val TEST_REQUEST_CODE = 89001

  fun requestCodeForId(id: String): Int {
    // Stable deterministic non-negative request code (avoid colliding with JourneyService IDs)
    var hash = 17
    for (ch in id) {
      hash = 31 * hash + ch.code
    }
    val positive = abs(if (hash == Int.MIN_VALUE) 0 else hash) % 900_000
    return 100_000 + positive
  }

  fun notificationIdForId(id: String, isTest: Boolean): Int {
    if (isTest) return 999_001
    return 200_000 + (requestCodeForId(id) % 500_000)
  }

  fun canScheduleExactAlarms(context: Context): Boolean {
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      alarmManager.canScheduleExactAlarms()
    } else {
      true
    }
  }

  fun ensureChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return

    // Dedicated silent-on-channel alarm channel: JamaatAlarmService plays audio via MediaPlayer
    // (USAGE_ALARM when silent-mode alarm is enabled, USAGE_NOTIFICATION otherwise) and handles
    // intermittent vibration itself to avoid duplicate audio/vibration.
    val alarmChannel = NotificationChannel(
      CHANNEL_ALARM,
      "Jamaat alarm reminders",
      NotificationManager.IMPORTANCE_HIGH,
    ).apply {
      description = "High-priority Jamaat reminder alerts with custom sound and vibration."
      setSound(null, null)
      enableVibration(false)
      enableLights(true)
      lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
    }
    manager.createNotificationChannel(alarmChannel)

    // Standard fallback channel for notifications when exact alarm fallback (Notifee) is used.
    if (manager.getNotificationChannel(CHANNEL_STANDARD) == null) {
      val soundUri = Uri.parse("android.resource://${context.packageName}/${R.raw.jamaat_reminder}")
      val standardChannel = NotificationChannel(
        CHANNEL_STANDARD,
        "Jamaat reminders",
        NotificationManager.IMPORTANCE_HIGH,
      ).apply {
        description = "Standard Jamaat reminder notifications."
        setSound(
          soundUri,
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build(),
        )
        enableVibration(true)
        vibrationPattern = longArrayOf(0L, 800L, 700L, 800L)
        lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
      }
      manager.createNotificationChannel(standardChannel)
    }
  }

  // Android keeps channel behavior after creation. Never reset user overrides.
  fun ensureFallbackChannel(context: Context, config: JamaatAlarmConfig) {
    ensureChannels(context)
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    if (config.soundEnabled && config.vibrationEnabled) return
    val manager = context.getSystemService(NotificationManager::class.java) ?: return
    val variant = when {
      config.soundEnabled -> "sound"
      config.vibrationEnabled -> "vibration"
      else -> "silent"
    }
    val id = "$CHANNEL_STANDARD-$variant"
    if (manager.getNotificationChannel(id) != null) return
    val channel = NotificationChannel(id, "Jamaat reminders ($variant)", NotificationManager.IMPORTANCE_HIGH)
    if (config.soundEnabled) {
      channel.setSound(
        Uri.parse("android.resource://${context.packageName}/${R.raw.jamaat_reminder}"),
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build(),
      )
    } else {
      channel.setSound(null, null)
    }
    channel.enableVibration(config.vibrationEnabled)
    manager.createNotificationChannel(channel)
  }

  fun canDeliver(context: Context, config: JamaatAlarmConfig): Boolean =
    config.masterEnabled && config.reminderEnabled && areNotificationsEnabled(context) &&
      !isChannelBlocked(context, CHANNEL_ALARM) && !isChannelBlocked(context, CHANNEL_STANDARD)

  fun isChannelBlocked(context: Context, channelId: String): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return false
    val channel = manager.getNotificationChannel(channelId) ?: return false
    return channel.importance == NotificationManager.IMPORTANCE_NONE
  }

  fun areNotificationsEnabled(context: Context): Boolean =
    NotificationManagerCompat.from(context).areNotificationsEnabled()

  private fun buildAlarmIntent(context: Context, alarm: ScheduledJamaatAlarm): Intent =
    Intent(context, JamaatAlarmReceiver::class.java).apply {
      action = if (alarm.isTest) ACTION_TEST_TRIGGER else ACTION_TRIGGER
      data = if (alarm.isTest) Uri.parse("jamaat://test") else Uri.parse("jamaat://reminder/${Uri.encode(alarm.id)}")
      putExtra(EXTRA_ALARM_ID, alarm.id)
      putExtra(EXTRA_MOSQUE_ID, alarm.mosqueId)
      putExtra(EXTRA_MOSQUE_NAME, alarm.mosqueName)
      putExtra(EXTRA_PRAYER, alarm.prayer)
      putExtra(EXTRA_TIMESTAMP, alarm.timestamp)
      putExtra(EXTRA_LEAD_MINUTES, alarm.leadMinutes)
      putExtra(EXTRA_TITLE, alarm.title)
      putExtra(EXTRA_BODY, alarm.body)
      putExtra(EXTRA_JAMAAT_TIME, alarm.jamaatTime)
      putExtra(EXTRA_IS_TEST, alarm.isTest)
    }

  private fun pendingIntentFor(
    context: Context,
    alarm: ScheduledJamaatAlarm,
    create: Boolean,
  ): PendingIntent? {
    val flags = (if (create) PendingIntent.FLAG_UPDATE_CURRENT else PendingIntent.FLAG_NO_CREATE) or
      PendingIntent.FLAG_IMMUTABLE
    val code = if (alarm.isTest) TEST_REQUEST_CODE else requestCodeForId(alarm.id)
    return PendingIntent.getBroadcast(
      context,
      code,
      buildAlarmIntent(context, alarm),
      flags,
    )
  }

  fun scheduleSingle(context: Context, alarm: ScheduledJamaatAlarm, allowInexactFallback: Boolean): Boolean {
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
    if (alarm.timestamp <= System.currentTimeMillis()) return false
    val pending = pendingIntentFor(context, alarm, create = true) ?: return false
    val canExact = canScheduleExactAlarms(context)
    return try {
      if (canExact) {
        alarmManager.setExactAndAllowWhileIdle(
          AlarmManager.RTC_WAKEUP,
          alarm.timestamp,
          pending,
        )
        true
      } else if (allowInexactFallback) {
        alarmManager.setAndAllowWhileIdle(
          AlarmManager.RTC_WAKEUP,
          alarm.timestamp,
          pending,
        )
        false
      } else {
        alarmManager.cancel(pending)
        pending.cancel()
        false
      }
    } catch (error: SecurityException) {
      Log.w(TAG, "Exact alarm permission revoked during scheduling for ${alarm.id}", error)
      if (allowInexactFallback) {
        try {
          alarmManager.setAndAllowWhileIdle(
            AlarmManager.RTC_WAKEUP,
            alarm.timestamp,
            pending,
          )
        } catch (_: Exception) {
          // Ignore fallback scheduling failure
        }
      }
      false
    }
  }

  fun cancelSingle(context: Context, alarm: ScheduledJamaatAlarm) {
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
    val pending = pendingIntentFor(context, alarm, create = false) ?: return
    alarmManager.cancel(pending)
    pending.cancel()
  }

  data class ScheduleResult(
    val scheduledCount: Int,
    val usedExactAlarm: Boolean,
    val canScheduleExactAlarms: Boolean,
  )

  fun reconcileAlarms(
    context: Context,
    desired: List<ScheduledJamaatAlarm>,
  ): ScheduleResult {
    ensureChannels(context)
    val now = System.currentTimeMillis()
    val validDesired = desired.filter { it.timestamp > now }.distinctBy { it.id }
    val existing = JamaatAlarmStore.loadScheduledAlarms(context)
    val desiredIds = validDesired.map { it.id }.toSet()

    // Cancel obsolete alarms first so switching mosques never leaves stale alarms.
    existing.filter { it.id !in desiredIds }.forEach { cancelSingle(context, it) }

    val activeMosqueId = JamaatAlarmStore.getActiveMosqueId(context)
    val desiredMosqueIds = validDesired.map { it.mosqueId }.toSet()
    val activeId = JamaatAlarmStore.getActiveReminderId(context)
    if (!activeId.isNullOrEmpty() && !activeId.startsWith("jamaat-test:") &&
      (desiredMosqueIds.isEmpty() || (activeMosqueId != null && activeMosqueId !in desiredMosqueIds))
    ) {
      JamaatAlarmService.stop(context, dismissNotification = true)
    }

    val canExact = canScheduleExactAlarms(context)
    if (!canExact) {
      // Cancel all native alarms so JS can fall back cleanly to Notifee without duplicates,
      // while retaining desired schedule metadata so Boot/Permission receiver can restore later.
      existing.forEach { cancelSingle(context, it) }
      JamaatAlarmStore.saveScheduledAlarms(context, validDesired)
      return ScheduleResult(
        scheduledCount = 0,
        usedExactAlarm = false,
        canScheduleExactAlarms = false,
      )
    }

    var scheduled = 0
    val persisted = mutableListOf<ScheduledJamaatAlarm>()
    for (alarm in validDesired) {
      val exactUsed = scheduleSingle(context, alarm, allowInexactFallback = false)
      if (exactUsed) {
        scheduled++
        persisted.add(alarm)
      }
    }
    JamaatAlarmStore.saveScheduledAlarms(context, persisted)
    return ScheduleResult(
      scheduledCount = scheduled,
      usedExactAlarm = scheduled > 0 || validDesired.isEmpty(),
      canScheduleExactAlarms = true,
    )
  }

  fun restorePersistedAlarms(context: Context): Int {
    val config = JamaatAlarmStore.loadConfig(context)
    if (!config.masterEnabled || !config.reminderEnabled) {
      cancelAllAlarms(context)
      return 0
    }
    if (!canScheduleExactAlarms(context)) {
      Log.i(TAG, "Exact alarm access unavailable during restore; skipping native exact restore.")
      return 0
    }
    ensureChannels(context)
    val now = System.currentTimeMillis()
    val persisted = JamaatAlarmStore.loadScheduledAlarms(context)
    val valid = persisted.filter { it.timestamp > now }.distinctBy { it.id }
    // Cancel stale entries first.
    persisted.filter { it.timestamp <= now }.forEach { cancelSingle(context, it) }

    var restored = 0
    for (alarm in valid) {
      if (scheduleSingle(context, alarm, allowInexactFallback = false)) {
        restored++
      }
    }
    JamaatAlarmStore.saveScheduledAlarms(context, valid)
    return restored
  }

  fun cancelAllAlarms(context: Context) {
    val testIntent = Intent(context, JamaatAlarmReceiver::class.java).apply {
      action = ACTION_TEST_TRIGGER
      data = Uri.parse("jamaat://test")
    }
    PendingIntent.getBroadcast(context, TEST_REQUEST_CODE, testIntent,
      PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)?.let {
      context.getSystemService(AlarmManager::class.java)?.cancel(it)
      it.cancel()
    }
    val existing = JamaatAlarmStore.loadScheduledAlarms(context)
    existing.forEach { cancelSingle(context, it) }
    JamaatAlarmStore.saveScheduledAlarms(context, emptyList())
    val activeId = JamaatAlarmStore.getActiveReminderId(context)
    if (!activeId.isNullOrEmpty()) {
      JamaatAlarmService.stop(context, dismissNotification = true)
    }
  }

  fun cancelMosqueAlarms(context: Context, mosqueId: String) {
    val existing = JamaatAlarmStore.loadScheduledAlarms(context)
    val (removed, kept) = existing.partition { it.mosqueId == mosqueId }
    removed.forEach { cancelSingle(context, it) }
    JamaatAlarmStore.saveScheduledAlarms(context, kept)
    val activeMosqueId = JamaatAlarmStore.getActiveMosqueId(context)
    val activeId = JamaatAlarmStore.getActiveReminderId(context)
    if (activeMosqueId == mosqueId && !activeId.isNullOrEmpty() && !activeId.startsWith("jamaat-test:")) {
      JamaatAlarmService.stop(context, dismissNotification = true)
    }
  }

  fun scheduleTestAlarm(context: Context, alarm: ScheduledJamaatAlarm): ScheduleResult {
    ensureChannels(context)
    val canExact = canScheduleExactAlarms(context)
    // Cancel any previous test reminder first.
    cancelSingle(context, alarm)
    val exactUsed = scheduleSingle(context, alarm, allowInexactFallback = true)
    return ScheduleResult(
      scheduledCount = 1,
      usedExactAlarm = exactUsed,
      canScheduleExactAlarms = canExact,
    )
  }
}
