package com.crossbeam.nativebridge

import android.app.Service
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

/** Keeps the existing native receiver process important while the TV UI is minimized.
 * Intentionally not sticky: the Expo module still owns the socket engine. */
class AlwaysReadyService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!enabled(this)) { stopSelf(); return START_NOT_STICKY }
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(NotificationChannel(CHANNEL, "Always Ready", NotificationManager.IMPORTANCE_LOW))
        }
        val builder = NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle("CrossBeam · Always Ready")
            .setContentText("Available to nearby devices")
            .setOngoing(true).setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
        val launch = packageManager.getLeanbackLaunchIntentForPackage(packageName)
            ?: packageManager.getLaunchIntentForPackage(packageName)
        if (launch != null) builder.setContentIntent(PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(ID, builder.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
            } else startForeground(ID, builder.build())
            running = true
        } catch (error: Exception) {
            android.util.Log.e("CrossBeamNative", "Always Ready service failed", error)
            running = false
            stopSelf()
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        running = false
        stopForeground(STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }

    companion object {
        const val CHANNEL = "crossbeam_always_ready"
        const val ID = 4102
        @Volatile var running = false
            private set
        fun prefs(context: Context) = context.getSharedPreferences("crossbeam_always_ready", Context.MODE_PRIVATE)
        fun enabled(context: Context) = prefs(context).getBoolean("enabled", false)
        fun notifyProgress(context: Context, transferred: Long, total: Long, status: String) {
            if (!running) return
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val terminal = status in listOf("completed", "failed", "cancelled", "rejected")
            val percent = if (total > 0) (transferred.toDouble() * 100 / total).toInt().coerceIn(0, 100) else 0
            val builder = NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(android.R.drawable.stat_sys_download)
                .setContentTitle(if (terminal) "CrossBeam · Always Ready" else "CrossBeam · Receiving files")
                .setContentText(if (terminal) "Available to nearby devices" else "$percent% received")
                .setOngoing(true).setOnlyAlertOnce(true)
            if (!terminal) builder.setProgress(100, percent, total <= 0)
            runCatching { manager.notify(ID, builder.build()) }
            if (terminal && status != "rejected") {
                val result = NotificationCompat.Builder(context, CHANNEL)
                    .setSmallIcon(android.R.drawable.stat_sys_download_done)
                    .setContentTitle(if (status == "completed") "Files received" else "Transfer $status")
                    .setContentText("Open CrossBeam to view History")
                    .setAutoCancel(true)
                val launch = context.packageManager.getLeanbackLaunchIntentForPackage(context.packageName)
                    ?: context.packageManager.getLaunchIntentForPackage(context.packageName)
                if (launch != null) result.setContentIntent(PendingIntent.getActivity(context, 1, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
                runCatching { manager.notify(4103, result.build()) }
            }
        }
    }
}
