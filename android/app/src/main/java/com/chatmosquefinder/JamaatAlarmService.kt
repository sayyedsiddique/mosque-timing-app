package com.chatmosquefinder

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

class JamaatAlarmService : Service() {
  companion object {
    private const val TAG = "JamaatAlarmService"
    private const val DEFAULT_NOTIFICATION_ID = 999_000
    private val VIBRATION_PATTERN = longArrayOf(0L, 800L, 700L)

    @Volatile
    private var activeService: JamaatAlarmService? = null

    fun start(context: Context, alarm: ScheduledJamaatAlarm) {
      val intent = Intent(context, JamaatAlarmService::class.java).apply {
        putExtra(JamaatAlarmScheduler.EXTRA_ALARM_ID, alarm.id)
        putExtra(JamaatAlarmScheduler.EXTRA_MOSQUE_ID, alarm.mosqueId)
        putExtra(JamaatAlarmScheduler.EXTRA_MOSQUE_NAME, alarm.mosqueName)
        putExtra(JamaatAlarmScheduler.EXTRA_PRAYER, alarm.prayer)
        putExtra(JamaatAlarmScheduler.EXTRA_TIMESTAMP, alarm.timestamp)
        putExtra(JamaatAlarmScheduler.EXTRA_LEAD_MINUTES, alarm.leadMinutes)
        putExtra(JamaatAlarmScheduler.EXTRA_TITLE, alarm.title)
        putExtra(JamaatAlarmScheduler.EXTRA_BODY, alarm.body)
        putExtra(JamaatAlarmScheduler.EXTRA_JAMAAT_TIME, alarm.jamaatTime)
        putExtra(JamaatAlarmScheduler.EXTRA_IS_TEST, alarm.isTest)
      }
      try {
        ContextCompat.startForegroundService(context, intent)
      } catch (error: Exception) {
        // Android 12+ may restrict starting a foreground service under extreme battery/background constraints.
        // Fall back to posting the notification directly so the user is still notified.
        Log.w(TAG, "Unable to start foreground service; posting fallback notification.", error)
        postFallbackNotification(context, alarm)
      }
    }

    fun stop(context: Context, dismissNotification: Boolean) {
      val service = activeService
      if (service != null) {
        service.finishSession(dismissNotification)
      } else {
        val activeNotifId = JamaatAlarmStore.getActiveNotificationId(context)
        if (dismissNotification && activeNotifId > 0) {
          NotificationManagerCompat.from(context).cancel(activeNotifId)
        }
        JamaatAlarmStore.setActiveReminder(context, null, null, 0)
        try {
          context.stopService(Intent(context, JamaatAlarmService::class.java))
        } catch (_: Exception) {
          // Service may not be running
        }
      }
    }

    fun buildViewMosquePendingIntent(
      context: Context,
      alarm: ScheduledJamaatAlarm,
      notificationId: Int,
    ): PendingIntent {
      val deepLink = if (alarm.mosqueId.isNotEmpty() && !alarm.isTest) {
        Uri.parse("chatmosquefinder://mosque/${Uri.encode(alarm.mosqueId)}")
      } else {
        Uri.parse("chatmosquefinder://notifications")
      }
      val intent = Intent(context, MainActivity::class.java).apply {
        action = Intent.ACTION_VIEW
        data = deepLink
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_CLEAR_TOP or
          Intent.FLAG_ACTIVITY_SINGLE_TOP
        putExtra(JamaatAlarmScheduler.EXTRA_ALARM_ID, alarm.id)
        putExtra(JamaatAlarmScheduler.EXTRA_MOSQUE_ID, alarm.mosqueId)
        putExtra(JamaatAlarmScheduler.EXTRA_NOTIFICATION_ID, notificationId)
        putExtra(JamaatAlarmScheduler.EXTRA_IS_TEST, alarm.isTest)
      }
      val reqCode = JamaatAlarmScheduler.requestCodeForId("view:${alarm.id}")
      return PendingIntent.getActivity(
        context,
        reqCode,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }

    fun buildStopPendingIntent(
      context: Context,
      alarm: ScheduledJamaatAlarm,
      notificationId: Int,
    ): PendingIntent {
      val intent = Intent(context, JamaatAlarmActionReceiver::class.java).apply {
        action = JamaatAlarmScheduler.ACTION_STOP
        data = Uri.parse("jamaat://stop/${Uri.encode(alarm.id)}")
        putExtra(JamaatAlarmScheduler.EXTRA_ALARM_ID, alarm.id)
        putExtra(JamaatAlarmScheduler.EXTRA_NOTIFICATION_ID, notificationId)
      }
      val reqCode = JamaatAlarmScheduler.requestCodeForId("stop:${alarm.id}")
      return PendingIntent.getBroadcast(
        context,
        reqCode,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }

    fun buildNotification(
      context: Context,
      alarm: ScheduledJamaatAlarm,
      notificationId: Int,
      ongoing: Boolean,
    ): Notification {
      JamaatAlarmScheduler.ensureChannels(context)
      val viewIntent = buildViewMosquePendingIntent(context, alarm, notificationId)
      val builder = NotificationCompat.Builder(context, JamaatAlarmScheduler.CHANNEL_ALARM)
        .setSmallIcon(R.mipmap.ic_launcher)
        .setContentTitle(alarm.title)
        .setContentText(alarm.body)
        .setStyle(NotificationCompat.BigTextStyle().bigText(alarm.body))
        .setPriority(NotificationCompat.PRIORITY_HIGH)
        .setCategory(if (ongoing) NotificationCompat.CATEGORY_ALARM else NotificationCompat.CATEGORY_REMINDER)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setAutoCancel(!ongoing)
        .setOngoing(ongoing)
        .setOnlyAlertOnce(true)
        .setContentIntent(viewIntent)
        .setSilent(true)

      if (ongoing) {
        val stopIntent = buildStopPendingIntent(context, alarm, notificationId)
        builder.addAction(0, "Stop Reminder", stopIntent)
      }
      if (alarm.mosqueId.isNotEmpty() && !alarm.isTest) {
        builder.addAction(0, "View Mosque", viewIntent)
      }
      return builder.build()
    }

    fun postFallbackNotification(context: Context, alarm: ScheduledJamaatAlarm) {
      if (!JamaatAlarmScheduler.canDeliver(context, JamaatAlarmStore.loadConfig(context))) return
      val notificationId = JamaatAlarmScheduler.notificationIdForId(alarm.id, alarm.isTest)
      val notification = buildNotification(context, alarm, notificationId, ongoing = false)
      try {
        NotificationManagerCompat.from(context).notify(notificationId, notification)
      } catch (error: SecurityException) {
        Log.w(TAG, "POST_NOTIFICATIONS denied while posting fallback notification.", error)
      }
    }
  }

  private val handler = Handler(Looper.getMainLooper())
  private var mediaPlayer: MediaPlayer? = null
  private var vibrator: Vibrator? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var audioFocusRequest: AudioFocusRequest? = null
  private var currentAlarm: ScheduledJamaatAlarm? = null
  private var currentNotificationId: Int = DEFAULT_NOTIFICATION_ID
  private var sessionToken: Int = 0
  private var autoStopRunnable: Runnable? = null

  private val audioFocusListener = AudioManager.OnAudioFocusChangeListener { focusChange ->
    if (focusChange == AudioManager.AUDIOFOCUS_LOSS ||
      focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT
    ) {
      Log.i(TAG, "Audio focus lost ($focusChange); stopping playback.")
      finishSession(dismissNotification = false)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val alarmId = intent?.getStringExtra(JamaatAlarmScheduler.EXTRA_ALARM_ID)
    if (alarmId.isNullOrEmpty()) {
      startForegroundSafe(DEFAULT_NOTIFICATION_ID, buildMinimalNotification())
      stopSelfCompat()
      return START_NOT_STICKY
    }

    val alarm = ScheduledJamaatAlarm(
      id = alarmId,
      mosqueId = intent.getStringExtra(JamaatAlarmScheduler.EXTRA_MOSQUE_ID) ?: "",
      mosqueName = intent.getStringExtra(JamaatAlarmScheduler.EXTRA_MOSQUE_NAME) ?: "",
      prayer = intent.getStringExtra(JamaatAlarmScheduler.EXTRA_PRAYER) ?: "Jamaat",
      timestamp = intent.getLongExtra(JamaatAlarmScheduler.EXTRA_TIMESTAMP, System.currentTimeMillis()),
      leadMinutes = intent.getIntExtra(JamaatAlarmScheduler.EXTRA_LEAD_MINUTES, 10),
      title = intent.getStringExtra(JamaatAlarmScheduler.EXTRA_TITLE) ?: "Jamaat Reminder",
      body = intent.getStringExtra(JamaatAlarmScheduler.EXTRA_BODY) ?: "",
      jamaatTime = intent.getStringExtra(JamaatAlarmScheduler.EXTRA_JAMAAT_TIME) ?: "",
      isTest = intent.getBooleanExtra(JamaatAlarmScheduler.EXTRA_IS_TEST, false),
    )

    // Ensure only ONE active reminder session runs at a time.
    stopAlertResources()

    val notificationId = JamaatAlarmScheduler.notificationIdForId(alarm.id, alarm.isTest)
    val notification = buildNotification(this, alarm, notificationId, ongoing = true)
    // Must call startForeground immediately to satisfy Android foreground service contract.
    if (!startForegroundSafe(notificationId, notification)) {
      postFallbackNotification(this, alarm)
      stopSelfCompat()
      return START_NOT_STICKY
    }

    val config = JamaatAlarmStore.loadConfig(this)
    if (!JamaatAlarmScheduler.canDeliver(this, config)) {
      finishSession(dismissNotification = true)
      return START_NOT_STICKY
    }

    activeService = this
    currentAlarm = alarm
    currentNotificationId = notificationId
    val token = ++sessionToken
    JamaatAlarmStore.setActiveReminder(this, alarm.id, alarm.mosqueId, notificationId)

    val durationSeconds = when (config.durationSeconds) {
      5, 15, 30 -> config.durationSeconds
      else -> 30
    }
    val durationMs = durationSeconds * 1000L

    acquireWakeLock(durationMs + 5_000L)

    val audioManager = getSystemService(Context.AUDIO_SERVICE) as? AudioManager
    val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
    val dndFilter = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && notificationManager != null) {
      notificationManager.currentInterruptionFilter
    } else {
      NotificationManager.INTERRUPTION_FILTER_ALL
    }

    val inCall = audioManager != null && (
      audioManager.mode == AudioManager.MODE_IN_CALL ||
        audioManager.mode == AudioManager.MODE_IN_COMMUNICATION ||
        audioManager.mode == AudioManager.MODE_RINGTONE
      )

    var startedAnyOutput = false

    if (config.soundEnabled && !inCall && audioManager != null) {
      startedAnyOutput = startSound(audioManager, config.silentModeAlarmEnabled, dndFilter)
    }

    if (config.vibrationEnabled && !inCall && dndFilter != NotificationManager.INTERRUPTION_FILTER_NONE) {
      val vibrated = startVibration(config.silentModeAlarmEnabled, audioManager)
      startedAnyOutput = startedAnyOutput || vibrated
    }

    if (!startedAnyOutput) {
      // No audio or vibration permitted (e.g., silent mode without alarm override, DND total silence, volume 0).
      // Keep the notification posted without holding a foreground service running.
      finishSession(dismissNotification = false)
      return START_NOT_STICKY
    }

    val runnable = Runnable {
      if (token == sessionToken) {
        finishSession(dismissNotification = false)
      }
    }
    autoStopRunnable = runnable
    handler.postDelayed(runnable, durationMs)

    return START_NOT_STICKY
  }

  private fun buildMinimalNotification(): Notification {
    JamaatAlarmScheduler.ensureChannels(this)
    return NotificationCompat.Builder(this, JamaatAlarmScheduler.CHANNEL_ALARM)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle("Jamaat Reminder")
      .setSilent(true)
      .build()
  }

  private fun startForegroundSafe(notificationId: Int, notification: Notification): Boolean {
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        startForeground(
          notificationId,
          notification,
          ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK,
        )
      } else {
        startForeground(notificationId, notification)
      }
      true
    } catch (error: Exception) {
      Log.w(TAG, "startForeground failed.", error)
      false
    }
  }

  private fun startSound(
    audioManager: AudioManager,
    silentModeAlarmEnabled: Boolean,
    dndFilter: Int,
  ): Boolean {
    if (silentModeAlarmEnabled) {
      // Respect Do Not Disturb total silence; allow alarm stream when DND permits alarms.
      if (dndFilter == NotificationManager.INTERRUPTION_FILTER_NONE) {
        Log.i(TAG, "DND total silence active; skipping alarm sound.")
        return false
      }
      // Never forcefully raise the device alarm volume.
      if (audioManager.getStreamVolume(AudioManager.STREAM_ALARM) <= 0) {
        Log.i(TAG, "Alarm stream volume is 0; skipping alarm sound.")
        return false
      }
    } else {
      // Respect normal notification mode, silent mode, vibrate mode, and DND.
      if (audioManager.ringerMode != AudioManager.RINGER_MODE_NORMAL) {
        Log.i(TAG, "Ringer not normal and silent-mode alarm disabled; skipping sound.")
        return false
      }
      if (dndFilter != NotificationManager.INTERRUPTION_FILTER_ALL) {
        Log.i(TAG, "DND active and silent-mode alarm disabled; skipping sound.")
        return false
      }
      if (audioManager.getStreamVolume(AudioManager.STREAM_NOTIFICATION) <= 0) {
        Log.i(TAG, "Notification stream volume is 0; skipping sound.")
        return false
      }
    }

    val usage = if (silentModeAlarmEnabled) {
      AudioAttributes.USAGE_ALARM
    } else {
      AudioAttributes.USAGE_NOTIFICATION
    }
    val streamType = if (silentModeAlarmEnabled) {
      AudioManager.STREAM_ALARM
    } else {
      AudioManager.STREAM_NOTIFICATION
    }
    val audioAttributes = AudioAttributes.Builder()
      .setUsage(usage)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()

    val focusGranted = requestAudioFocus(audioManager, audioAttributes, streamType)
    if (!focusGranted) {
      Log.i(TAG, "Audio focus denied; skipping sound playback.")
      return false
    }

    return try {
      val soundUri = Uri.parse("android.resource://$packageName/${R.raw.jamaat_reminder}")
      val player = MediaPlayer().apply {
        setAudioAttributes(audioAttributes)
        setDataSource(this@JamaatAlarmService, soundUri)
        isLooping = true
        setOnErrorListener { _, what, extra ->
          Log.w(TAG, "MediaPlayer error what=$what extra=$extra")
          releaseMediaPlayer()
          true
        }
        prepare()
        start()
      }
      mediaPlayer = player
      true
    } catch (error: Exception) {
      Log.w(TAG, "Could not start custom reminder sound.", error)
      releaseMediaPlayer()
      abandonAudioFocus(audioManager)
      false
    }
  }

  @Suppress("DEPRECATION")
  private fun requestAudioFocus(
    audioManager: AudioManager,
    audioAttributes: AudioAttributes,
    streamType: Int,
  ): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
        .setAudioAttributes(audioAttributes)
        .setAcceptsDelayedFocusGain(false)
        .setOnAudioFocusChangeListener(audioFocusListener, handler)
        .build()
      audioFocusRequest = request
      audioManager.requestAudioFocus(request) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    } else {
      audioManager.requestAudioFocus(
        audioFocusListener,
        streamType,
        AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK,
      ) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    }
  }

  @Suppress("DEPRECATION")
  private fun abandonAudioFocus(audioManager: AudioManager?) {
    if (audioManager == null) return
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        audioFocusRequest?.let { audioManager.abandonAudioFocusRequest(it) }
        audioFocusRequest = null
      } else {
        audioManager.abandonAudioFocus(audioFocusListener)
      }
    } catch (_: Exception) {
      // Ignore audio focus release errors
    }
  }

  @Suppress("DEPRECATION")
  private fun startVibration(
    silentModeAlarmEnabled: Boolean,
    audioManager: AudioManager?,
  ): Boolean {
    // Respect silent mode if user disabled silent-mode alarm and device is in silent (non-vibrate) mode.
    if (!silentModeAlarmEnabled && audioManager?.ringerMode == AudioManager.RINGER_MODE_SILENT) {
      return false
    }
    val vib = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val manager = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
      manager?.defaultVibrator
    } else {
      getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }
    if (vib == null || !vib.hasVibrator()) return false

    return try {
      vibrator = vib
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val effect = VibrationEffect.createWaveform(VIBRATION_PATTERN, 0)
        if (silentModeAlarmEnabled) {
          val attributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
          vib.vibrate(effect, attributes)
        } else {
          vib.vibrate(effect)
        }
      } else {
        vib.vibrate(VIBRATION_PATTERN, 0)
      }
      true
    } catch (error: Exception) {
      Log.w(TAG, "Vibration failed.", error)
      false
    }
  }

  private fun acquireWakeLock(timeoutMs: Long) {
    try {
      val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return
      val lock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ChatMosqueFinder:JamaatAlarm")
      lock.setReferenceCounted(false)
      lock.acquire(timeoutMs)
      wakeLock = lock
    } catch (error: Exception) {
      Log.w(TAG, "WakeLock unavailable.", error)
    }
  }

  private fun releaseWakeLock() {
    try {
      wakeLock?.let { if (it.isHeld) it.release() }
    } catch (_: Exception) {
      // Ignore wake lock release error
    } finally {
      wakeLock = null
    }
  }

  private fun releaseMediaPlayer() {
    try {
      mediaPlayer?.let {
        if (it.isPlaying) it.stop()
        it.reset()
        it.release()
      }
    } catch (_: Exception) {
      // Ignore MediaPlayer release errors
    } finally {
      mediaPlayer = null
    }
  }

  private fun stopAlertResources() {
    autoStopRunnable?.let { handler.removeCallbacks(it) }
    autoStopRunnable = null
    releaseMediaPlayer()
    abandonAudioFocus(getSystemService(Context.AUDIO_SERVICE) as? AudioManager)
    try {
      vibrator?.cancel()
    } catch (_: Exception) {
      // Ignore vibrator cancel errors
    } finally {
      vibrator = null
    }
    releaseWakeLock()
  }

  private fun finishSession(dismissNotification: Boolean) {
    stopAlertResources()
    val alarm = currentAlarm
    val notificationId = currentNotificationId
    JamaatAlarmStore.setActiveReminder(this, null, null, 0)
    currentAlarm = null

    if (dismissNotification) {
      if (notificationId > 0) {
        NotificationManagerCompat.from(this).cancel(notificationId)
      }
      stopForegroundCompat(removeNotification = true)
    } else {
      // Replace ongoing alarm notification with a clean non-ongoing reminder notification
      // so the user still sees the reminder and can tap View Mosque.
      stopForegroundCompat(removeNotification = false)
      if (alarm != null && JamaatAlarmScheduler.areNotificationsEnabled(this)) {
        try {
          NotificationManagerCompat.from(this).notify(
            notificationId,
            buildNotification(this, alarm, notificationId, ongoing = false),
          )
        } catch (_: SecurityException) {
          // Ignore if permission revoked mid-playback
        }
      }
    }
    activeService = null
    stopSelfCompat()
  }

  @Suppress("DEPRECATION")
  private fun stopForegroundCompat(removeNotification: Boolean) {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        stopForeground(if (removeNotification) STOP_FOREGROUND_REMOVE else STOP_FOREGROUND_DETACH)
      } else {
        stopForeground(removeNotification)
      }
    } catch (_: Exception) {
      // Ignore if not in foreground
    }
  }

  private fun stopSelfCompat() {
    try {
      stopSelf()
    } catch (_: Exception) {
      // Ignore
    }
  }

  override fun onDestroy() {
    stopAlertResources()
    if (activeService === this) {
      activeService = null
    }
    super.onDestroy()
  }
}
