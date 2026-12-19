package com.chatmosquefinder

import android.app.AlarmManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationManagerCompat

private const val MAX_STALE_MS = 5 * 60_000L

class JamaatAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action
    if (action != JamaatAlarmScheduler.ACTION_TRIGGER &&
      action != JamaatAlarmScheduler.ACTION_TEST_TRIGGER
    ) return

    val id = intent.getStringExtra(JamaatAlarmScheduler.EXTRA_ALARM_ID) ?: return
    val isTest = intent.getBooleanExtra(JamaatAlarmScheduler.EXTRA_IS_TEST, false) ||
      action == JamaatAlarmScheduler.ACTION_TEST_TRIGGER
    val timestamp = intent.getLongExtra(JamaatAlarmScheduler.EXTRA_TIMESTAMP, System.currentTimeMillis())

    val config = JamaatAlarmStore.loadConfig(context)
    if (!isTest && (!config.masterEnabled || !config.reminderEnabled)) {
      Log.i("JamaatAlarmReceiver", "Reminder disabled; skipping $id")
      return
    }

    // Drop stale alarms delivered far past their scheduled occurrence (e.g., after long power-off).
    if (!isTest && System.currentTimeMillis() - timestamp > MAX_STALE_MS) {
      Log.i("JamaatAlarmReceiver", "Dropping stale reminder $id")
      return
    }

    val alarm = ScheduledJamaatAlarm(
      id = id,
      mosqueId = intent.getStringExtra(JamaatAlarmScheduler.EXTRA_MOSQUE_ID) ?: "",
      mosqueName = intent.getStringExtra(JamaatAlarmScheduler.EXTRA_MOSQUE_NAME) ?: "",
      prayer = intent.getStringExtra(JamaatAlarmScheduler.EXTRA_PRAYER) ?: "Jamaat",
      timestamp = timestamp,
      leadMinutes = intent.getIntExtra(JamaatAlarmScheduler.EXTRA_LEAD_MINUTES, config.leadMinutes),
      title = intent.getStringExtra(JamaatAlarmScheduler.EXTRA_TITLE) ?: "Jamaat Reminder",
      body = intent.getStringExtra(JamaatAlarmScheduler.EXTRA_BODY) ?: "",
      jamaatTime = intent.getStringExtra(JamaatAlarmScheduler.EXTRA_JAMAAT_TIME) ?: "",
      isTest = isTest,
    )

    JamaatAlarmStore.recordDelivered(context, alarm)
    JamaatAlarmService.start(context, alarm)
  }
}

class JamaatAlarmActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != JamaatAlarmScheduler.ACTION_STOP) return
    val notificationId = intent.getIntExtra(JamaatAlarmScheduler.EXTRA_NOTIFICATION_ID, 0)
    JamaatAlarmService.stop(context, dismissNotification = true)
    if (notificationId > 0) {
      NotificationManagerCompat.from(context).cancel(notificationId)
    }
  }
}

class JamaatBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    val exactAlarmChanged = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
      action == AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED
    val supported = action == Intent.ACTION_BOOT_COMPLETED ||
      action == Intent.ACTION_MY_PACKAGE_REPLACED ||
      action == Intent.ACTION_TIME_CHANGED ||
      action == Intent.ACTION_TIMEZONE_CHANGED ||
      exactAlarmChanged
    if (!supported) return

    try {
      val restored = JamaatAlarmScheduler.restorePersistedAlarms(context)
      Log.i("JamaatBootReceiver", "Restored $restored Jamaat alarms on $action")
    } catch (error: Exception) {
      Log.w("JamaatBootReceiver", "Failed restoring Jamaat alarms on $action", error)
    }
  }
}
