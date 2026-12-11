package com.crossbeam.nativebridge

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import java.util.UUID

/** Lightweight native Android share target; no React root or app navigation. */
class ShareReceiverActivity : Activity() {
  private lateinit var summary: TextView
  private lateinit var list: LinearLayout
  private lateinit var progress: ProgressBar
  private val handler = Handler(Looper.getMainLooper())
  private val inbox = AndroidShareInbox()
  private var files: List<Map<String, Any?>> = emptyList()
  private var startedAt = 0L
  private var sending = false
  private var transferId: String? = null

  private val refresh = object : Runnable {
    override fun run() {
      if (isFinishing || sending) return
      renderPeers()
      if (System.currentTimeMillis() - startedAt < 18_000L) handler.postDelayed(this, 900L)
      else if (CrossBeamEngine.visiblePeers().isEmpty()) summary.text =
        "No devices found. Check that the other device is nearby and ready."
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window.statusBarColor = Color.rgb(248, 249, 252)
    window.navigationBarColor = Color.rgb(248, 249, 252)
    window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(22), dp(20), dp(22), dp(18))
      setBackgroundColor(Color.rgb(248, 249, 252))
    }
    root.addView(TextView(this).apply {
      text = "CROSSBEAM"
      textSize = 12f
      letterSpacing = .18f
      setTextColor(Color.rgb(91, 100, 118))
      typeface = Typeface.DEFAULT_BOLD
    })
    root.addView(TextView(this).apply {
      text = "Quick Share"
      textSize = 25f
      setTextColor(Color.rgb(22, 28, 40))
      typeface = Typeface.DEFAULT_BOLD
      setPadding(0, dp(8), 0, dp(3))
    })
    summary = TextView(this).apply {
      textSize = 14f
      setTextColor(Color.rgb(91, 100, 118))
    }
    root.addView(summary)
    progress = ProgressBar(this).apply { visibility = View.GONE }
    root.addView(progress)
    list = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(0, dp(14), 0, dp(10))
    }
    root.addView(list, LinearLayout.LayoutParams(-1, 0, 1f))
    root.addView(Button(this).apply {
      text = "Open CrossBeam"
      setOnClickListener { openFullApp() }
    })
    setContentView(root)
    acceptIntent(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    acceptIntent(intent)
  }

  private fun acceptIntent(incoming: Intent?) {
    if (incoming == null || !inbox.enqueue(incoming)) {
      summary.text = "Couldn't read the shared files. Try sharing them again."
      return
    }
    val batch = inbox.consume(contentResolver).lastOrNull()
    files = (batch?.get("files") as? List<Map<String, Any?>>).orEmpty()
    val error = batch?.get("error") as? String
    if (error != null || files.isEmpty()) {
      summary.text = error ?: "No supported files were included."
      return
    }
    summary.text = files.size.toString() + if (files.size == 1) " file ready" else " files ready"
    startNativeDiscovery()
  }

  private fun startNativeDiscovery() {
    CrossBeamEngine.initialize(applicationContext)
    val requiredPermissions = buildList {
      // Android 13+ uses the Nearby Wi-Fi permission instead of location
      // for Wi-Fi Direct discovery. Location remains required on Android 12L
      // and earlier.
      if (android.os.Build.VERSION.SDK_INT >= 33) {
        add(android.Manifest.permission.NEARBY_WIFI_DEVICES)
      } else {
        add(android.Manifest.permission.ACCESS_FINE_LOCATION)
      }
      // Bluetooth discovery permissions are runtime permissions on Android 12+.
      if (android.os.Build.VERSION.SDK_INT >= 31) {
        add(android.Manifest.permission.BLUETOOTH_SCAN)
        add(android.Manifest.permission.BLUETOOTH_CONNECT)
      }
    }.filter { checkSelfPermission(it) != android.content.pm.PackageManager.PERMISSION_GRANTED }
    if (requiredPermissions.isNotEmpty()) {
      summary.text = "Allow nearby-device access to find CrossBeam devices."
      requestPermissions(requiredPermissions.toTypedArray(), PERMISSION_REQUEST)
      return
    }
    runCatching { CrossBeamEngine.startDiscovery() }.onFailure {
      summary.text = "Nearby discovery couldn't start. Open CrossBeam to check permissions."
    }
    startedAt = System.currentTimeMillis()
    handler.removeCallbacks(refresh)
    handler.post(refresh)
  }

  override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    if (requestCode != PERMISSION_REQUEST) return
    val essential = buildList {
      if (android.os.Build.VERSION.SDK_INT >= 33) {
        add(android.Manifest.permission.NEARBY_WIFI_DEVICES)
      } else {
        add(android.Manifest.permission.ACCESS_FINE_LOCATION)
      }
      if (android.os.Build.VERSION.SDK_INT >= 31) {
        add(android.Manifest.permission.BLUETOOTH_SCAN)
        add(android.Manifest.permission.BLUETOOTH_CONNECT)
      }
    }
    if (essential.all { checkSelfPermission(it) == android.content.pm.PackageManager.PERMISSION_GRANTED }) {
      startNativeDiscovery()
    } else {
      summary.text = "Nearby access wasn't granted. You can still open CrossBeam to manage permissions."
    }
  }

  private fun renderPeers() {
    val peers = runCatching { CrossBeamEngine.visiblePeers() }.getOrDefault(emptyList())
      .sortedByDescending { it["isTransferReady"] == true }
    list.removeAllViews()
    peers.forEach { peer ->
      val id = peer["id"] as? String ?: return@forEach
      val name = peer["name"] as? String ?: "CrossBeam device"
      val ready = peer["isTransferReady"] == true ||
        peer["connection"] == "wifi-direct" || peer["wifiDirectAddress"] != null
      list.addView(Button(this).apply {
        text = name + "\n" + if (ready) "Nearby · tap to send" else "Nearby · not ready yet"
        isEnabled = ready && !sending
        gravity = Gravity.START or Gravity.CENTER_VERTICAL
        setOnClickListener { sendTo(id, name, peer) }
      }, LinearLayout.LayoutParams(-1, dp(58)).apply { bottomMargin = dp(7) })
    }
    if (peers.isEmpty()) summary.text = "Looking for nearby CrossBeam devices…"
    else summary.text = peers.size.toString() + " nearby " + if (peers.size == 1) "device" else "devices"
  }

  private fun sendTo(id: String, name: String, peer: Map<String, Any?>) {
    if (sending) return
    sending = true
    transferId = "quick-" + UUID.randomUUID().toString()
    progress.visibility = View.VISIBLE
    summary.text = "Connecting to " + name + "…"
    list.removeAllViews()
    runCatching {
      CrossBeamEngine.sendFilesToPeer(
        transferId!!, id, peer, files,
        peer["connection"] == "wifi-direct" || peer["isTransferReady"] != true
      )
    }.onFailure {
      sending = false
      progress.visibility = View.GONE
      summary.text = it.message ?: "Couldn't start the transfer."
      renderPeers()
      return
    }
    handler.postDelayed(object : Runnable {
      override fun run() {
        val activeId = transferId ?: return
        if (CrossBeamEngine.activeSockets.containsKey(activeId)) {
          summary.text = "Sending to " + name + "…"
          handler.postDelayed(this, 500L)
        } else {
          sending = false
          progress.visibility = View.GONE
          summary.text = "Transfer session ended. Check the receiving device."
          list.addView(Button(this@ShareReceiverActivity).apply {
            text = "Send another"
            setOnClickListener {
              transferId = null
              startNativeDiscovery()
            }
          })
        }
      }
    }, 500L)
  }

  private fun openFullApp() {
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      it.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_NEW_TASK)
      startActivity(it)
    }
    finish()
  }

  @Deprecated("Deprecated in Android API; retained for compatibility with the share Activity back gesture")
  override fun onBackPressed() {
    if (sending) {
      android.widget.Toast.makeText(this, "Keep Quick Share open until the transfer finishes.", android.widget.Toast.LENGTH_SHORT).show()
      return
    }
    super.onBackPressed()
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    super.onDestroy()
  }

  private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

  private companion object { const val PERMISSION_REQUEST = 7402 }
}
