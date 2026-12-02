package com.crossbeam.nativebridge

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.content.ContextCompat

class AlwaysReadyBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
        if (!CrossBeamEngine.isAndroidTv(context) || !AlwaysReadyService.enabled(context) ||
            !AlwaysReadyService.prefs(context).getBoolean("startOnBoot", false)) return
        runCatching {
            ContextCompat.startForegroundService(context, Intent(context, AlwaysReadyService::class.java))
        }.onFailure { Log.w("CrossBeamNative", "Always Ready boot start unavailable", it) }
    }
}
