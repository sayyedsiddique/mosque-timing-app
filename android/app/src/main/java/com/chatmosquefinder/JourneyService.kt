package com.chatmosquefinder

import android.app.*
import android.content.Intent
import android.location.Location
import android.content.BroadcastReceiver
import android.content.Context
import android.os.Looper
import com.google.android.gms.location.*
import android.os.Build

import com.facebook.react.bridge.*

class JourneyModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {
    override fun getName() = "JourneyLocation"

    @ReactMethod fun start(promise: Promise) {
        if (context.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) !=
            android.content.pm.PackageManager.PERMISSION_GRANTED) {
            promise.reject("JOURNEY_PERMISSION", "Precise location required")
            return
        }
        try {
            JourneyService.emit = { location ->
                context.emitDeviceEvent("JourneyFix", Arguments.createMap().apply {
                    putDouble("latitude", location.latitude)
                    putDouble("longitude", location.longitude)
                    putDouble("accuracy", location.accuracy.toDouble())
                    putDouble("timestamp", location.time.toDouble())
                    if (location.hasSpeed()) putDouble("speed", location.speed.toDouble())
                })
            }
            val intent = Intent(context, JourneyService::class.java)
            if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent)
            else context.startService(intent)
            promise.resolve(null)
        } catch (error: Exception) {
            JourneyService.emit = null
            promise.reject("JOURNEY_START", error)
        }
    }

    @ReactMethod fun setFence(options: ReadableMap) {
        val lat = options.getDouble("latitude")
        val lng = options.getDouble("longitude")
        val radius = options.getDouble("radiusMeters").toFloat()
        val interval = options.getDouble("intervalSeconds").toLong() * 1000
        context.runOnUiQueueThread { JourneyService.active?.configure(lat, lng, radius, interval) }
    }

    @ReactMethod fun resumeFence() {
        context.runOnUiQueueThread { JourneyService.active?.retryFence?.invoke() }
    }

    @ReactMethod fun stop() {
        JourneyService.emit = null
        context.stopService(Intent(context, JourneyService::class.java))
    }

    override fun invalidate() {
        stop()
        super.invalidate()
    }
}

class JourneyExit : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val event = GeofencingEvent.fromIntent(intent) ?: return
        if (!event.hasError() && event.geofenceTransition == Geofence.GEOFENCE_TRANSITION_EXIT) {
            JourneyService.active?.refresh()
        }
    }
}

class JourneyService : Service() {
    companion object {
        var active: JourneyService? = null
        @Volatile var emit: ((Location) -> Unit)? = null
    }
    private val fused by lazy { LocationServices.getFusedLocationProviderClient(this) }
    private val fences by lazy { LocationServices.getGeofencingClient(this) }
    private val exitIntent by lazy {
        val mutable = if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
        PendingIntent.getBroadcast(this, 0, Intent(this, JourneyExit::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or mutable)
    }
    private val callback = object : LocationCallback() {
        override fun onLocationResult(result: LocationResult) {
            result.lastLocation?.let { if (active === this@JourneyService) emit?.invoke(it) }
        }
    }
    private var cadence = 0L

    @Suppress("MissingPermission")
    private fun sample(interval: Long) {
        if (cadence == interval) return
        cadence = interval
        val request = LocationRequest.Builder(Priority.PRIORITY_BALANCED_POWER_ACCURACY, interval)
            .setMinUpdateIntervalMillis(interval / 2).setMaxUpdateAgeMillis(0).build()
        fused.requestLocationUpdates(request, callback, Looper.getMainLooper())
            .addOnFailureListener { android.util.Log.w("Journey", "Location sampling unavailable", it) }
    }

    @Suppress("MissingPermission")
    fun refresh() {
        fused.getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, null)
            .addOnSuccessListener { if (active === this && it != null) emit?.invoke(it) }
    }

    var retryFence: (() -> Unit)? = null
    fun configure(lat: Double, lng: Double, radius: Float, interval: Long) {
        sample(interval)
        retryFence = { configure(lat, lng, radius, interval) }
        if (Build.VERSION.SDK_INT >= 29 && checkSelfPermission(
            android.Manifest.permission.ACCESS_BACKGROUND_LOCATION
        ) != android.content.pm.PackageManager.PERMISSION_GRANTED) return
        // A stable request ID replaces the previous circle without accumulating regions.
        val circle = Geofence.Builder().setRequestId("jamaat-area")
            .setCircularRegion(lat, lng, radius)
            .setTransitionTypes(Geofence.GEOFENCE_TRANSITION_EXIT)
            .setExpirationDuration(Geofence.NEVER_EXPIRE).build()
        val request = GeofencingRequest.Builder().setInitialTrigger(0).addGeofence(circle).build()
        fences.addGeofences(request, exitIntent).addOnFailureListener {
            android.util.Log.w("Journey", "Using sampled distance fallback", it)
        }
    }

    override fun onBind(intent: Intent?) = null

    @Suppress("DEPRECATION")
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val channel = "journey-location"
        val builder = if (Build.VERSION.SDK_INT >= 26) {
            getSystemService(NotificationManager::class.java).createNotificationChannel(
                NotificationChannel(channel, "Travel detection", NotificationManager.IMPORTANCE_LOW)
            )
            Notification.Builder(this, channel)
        } else Notification.Builder(this).setPriority(Notification.PRIORITY_LOW)
        try {
            startForeground(7201, builder.setSmallIcon(android.R.drawable.ic_menu_mylocation)
                .setContentTitle("Jamaat travel detection")
                .setContentText("Using location to pause reminders during travel. Manage in Profile.")
                .setOngoing(true).build())
            active = this
            sample(60000L)
            refresh()
        } catch (error: SecurityException) {
            stopSelf()
        }
        return START_NOT_STICKY
    }
    override fun onDestroy() {
        active = null
        fused.removeLocationUpdates(callback)
        fences.removeGeofences(exitIntent)
        super.onDestroy()
    }
}
