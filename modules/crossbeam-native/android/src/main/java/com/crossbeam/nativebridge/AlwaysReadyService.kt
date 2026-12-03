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
import android.os.Handler
import android.os.Looper
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.LinkProperties
import androidx.core.app.NotificationCompat

/** Service owns the native receiver independently of the Expo UI. */
class AlwaysReadyService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private var watching = false
    private val refresh = Runnable { if (running && enabled(this)) CrossBeamEngine.refreshReceiverAdvertisement() }
    private fun scheduleRefresh() { handler.removeCallbacks(refresh); handler.postDelayed(refresh, 1200) }
    private val networkCallback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) = scheduleRefresh()
        override fun onLost(network: Network) = scheduleRefresh()
        override fun onLinkPropertiesChanged(network: Network, properties: LinkProperties) = scheduleRefresh()
    }
    private fun watchNetwork() {
        if (watching) return
        val manager = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val request = NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI).addTransportType(NetworkCapabilities.TRANSPORT_ETHERNET).build()
        runCatching { manager.registerNetworkCallback(request, networkCallback); watching = true }
            .onFailure { android.util.Log.w("CrossBeamNative", "Network watcher unavailable", it) }
    }
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!enabled(this)) { stopSelf(); return START_NOT_STICKY }
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(NotificationChannel(CHANNEL, NativeLanguage.text(this, R.string.cb_lang_ready), NotificationManager.IMPORTANCE_LOW))
            manager.createNotificationChannel(NotificationChannel(RESULT_CHANNEL, NativeLanguage.text(this, R.string.cb_lang_results), NotificationManager.IMPORTANCE_HIGH).apply {
                description = "Alerts when background file transfers complete or fail"
            })
        }
        val builder = NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle("CrossBeam · " + NativeLanguage.text(this, R.string.cb_lang_ready))
            .setContentText(NativeLanguage.text(this, R.string.cb_lang_available))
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
            CrossBeamEngine.startServiceReceiver(this)
            watchNetwork()
        } catch (error: Exception) {
            android.util.Log.e("CrossBeamNative", "Always Ready service failed", error)
            running = false
            stopSelf()
        }
        return if (running) START_STICKY else START_NOT_STICKY
    }

    override fun onDestroy() {
        running = false
        TvApprovalOverlay.dismiss()
        handler.removeCallbacks(refresh)
        if (watching) runCatching { (getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager).unregisterNetworkCallback(networkCallback) }
        watching = false
        CrossBeamEngine.stopServiceReceiver()
        stopForeground(STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }

    companion object {
        const val CHANNEL = "crossbeam_always_ready"
        const val RESULT_CHANNEL = "crossbeam_transfer_results"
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
                .setContentTitle("CrossBeam · " + NativeLanguage.text(context, if (terminal) R.string.cb_lang_ready else R.string.cb_lang_receiving))
                .setContentText(if (terminal) NativeLanguage.text(context, R.string.cb_lang_available) else "$percent%")
                .setOngoing(true).setOnlyAlertOnce(true)
            if (!terminal) builder.setProgress(100, percent, total <= 0)
            runCatching { manager.notify(ID, builder.build()) }
            if (terminal && status != "rejected") {
                val result = NotificationCompat.Builder(context, RESULT_CHANNEL)
                    .setSmallIcon(android.R.drawable.stat_sys_download_done)
                    .setContentTitle(NativeLanguage.text(context, when (status) { "completed" -> R.string.cb_lang_received; "cancelled" -> R.string.cb_lang_cancelled; else -> R.string.cb_lang_failed }))
                    .setContentText(NativeLanguage.text(context, R.string.cb_lang_history))
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setCategory(NotificationCompat.CATEGORY_STATUS)
                    .setAutoCancel(true)
                val launch = context.packageManager.getLeanbackLaunchIntentForPackage(context.packageName)
                    ?: context.packageManager.getLaunchIntentForPackage(context.packageName)
                if (launch != null) result.setContentIntent(PendingIntent.getActivity(context, 1, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
                runCatching { manager.notify(4103, result.build()) }
                    .onFailure { android.util.Log.w("CrossBeamNative", "Unable to post transfer result notification", it) }
            }
        }
    }
}
