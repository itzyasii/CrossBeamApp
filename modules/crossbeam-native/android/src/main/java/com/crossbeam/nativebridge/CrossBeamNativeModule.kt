package com.crossbeam.nativebridge

import android.Manifest
import android.app.Notification
import android.content.Context
import android.content.ContentValues
import android.content.ClipData
import android.content.Intent
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.IpPrefix
import android.net.Network
import android.net.NetworkCapabilities
import android.net.Uri
import android.provider.MediaStore
import android.provider.Settings
import android.media.MediaScannerConnection
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Environment
import android.os.SystemClock
import android.util.Log
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.RandomAccessFile
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.net.SocketTimeoutException
import java.security.MessageDigest
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.bluetooth.le.BluetoothLeAdvertiser
import android.bluetooth.le.BluetoothLeScanner
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.os.ParcelUuid
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import java.util.UUID
import java.io.ByteArrayOutputStream
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CompletableFuture
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Semaphore
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import kotlin.concurrent.thread
import kotlin.math.max
import kotlin.text.Charsets

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import android.util.Base64

import android.net.wifi.p2p.WifiP2pConfig
import android.app.NotificationManager
import android.app.ActivityManager
import android.app.NotificationChannel
import android.app.PendingIntent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import android.net.wifi.p2p.WifiP2pDevice
import android.net.wifi.p2p.WifiP2pManager
import android.net.wifi.p2p.nsd.WifiP2pDnsSdServiceInfo
import android.net.wifi.p2p.nsd.WifiP2pDnsSdServiceRequest
import android.content.IntentFilter
import android.content.BroadcastReceiver

class CrossBeamNativeModule : Module() {
  private val shareInbox = AndroidShareInbox()
  companion object {
    @JvmStatic fun handleNotificationActionFromReceiver(transferId: String, accepted: Boolean) {
      CrossBeamEngine.onNotificationAction(transferId, accepted)
    }
  }
  override fun definition() = ModuleDefinition {
    with(CrossBeamEngine) {
    Name("CrossBeamNative")

    OnCreate {
      val context = appContext.reactContext ?: return@OnCreate
      attach(this@CrossBeamNativeModule, context) { name, payload -> this@CrossBeamNativeModule.sendEvent(name, payload) }
    }

    OnDestroy { detach(this@CrossBeamNativeModule) }

    Events(
      "onAndroidShareReceived",
      "onPeerFound",
      "onPeerLost",
      "onTransferProgress",
      "onIncomingTransferRequest",
      "onWiFiDirectPeersChanged",
      "onWiFiDirectConnectionChanged"
    )

    OnNewIntent { intent ->
      if (shareInbox.enqueue(intent)) this@CrossBeamNativeModule.sendEvent("onAndroidShareReceived", emptyMap<String, Any>())
    }

    OnActivityEntersBackground {
      tvForeground = false
      runtimeContext()?.let { TvApprovalOverlay.refresh(it) }
    }

    OnActivityEntersForeground {
      tvForeground = true
      TvApprovalOverlay.dismiss()
      val intent = appContext.currentActivity?.intent
      if (intent != null && shareInbox.enqueue(intent)) {
        this@CrossBeamNativeModule.sendEvent("onAndroidShareReceived", emptyMap<String, Any>())
      }
    }

    AsyncFunction("consumeAndroidShares") {
      appContext.currentActivity?.intent?.let { shareInbox.enqueue(it) }
      val context = runtimeContext() ?: return@AsyncFunction emptyList<Map<String, Any?>>()
      shareInbox.consume(context.contentResolver)
    }

    AsyncFunction("getDeviceLocale") {
      NativeLanguage.deviceLocale(runtimeContext() ?: throw IllegalStateException("App context unavailable"))
    }
    AsyncFunction("setLanguagePreference") { preference: String ->
      NativeLanguage.setPreference(runtimeContext() ?: throw IllegalStateException("App context unavailable"), preference)
    }

    AsyncFunction("isAvailable") {
      true
    }

    AsyncFunction("isWifiEnabled") {
      val context = runtimeContext() ?: return@AsyncFunction false
      val wifi = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
      wifi?.isWifiEnabled == true
    }

    AsyncFunction("openWifiSettings") {
      val context = runtimeContext() ?: throw IllegalStateException("App context unavailable")
      val panelIntent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        Intent(Settings.Panel.ACTION_WIFI)
      } else {
        Intent(Settings.ACTION_WIFI_SETTINGS)
      }
      panelIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(panelIntent)
      } catch (_: Exception) {
        context.startActivity(
          Intent(Settings.ACTION_WIFI_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      }
      Unit
    }

    AsyncFunction("getPlatformCapabilities") {
      val capabilities = mutableListOf(
        "local-network-discovery",
        "local-network-advertising",
        "socket-stream-transfer",
        "app-managed-chunk-stream",
        "chunk-ack-resume",
        "sha256-integrity",
        "ble-discovery",
        "ble-advertising"
      )
      val context = appContext.reactContext
      if (
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
        context?.packageManager?.hasSystemFeature(PackageManager.FEATURE_WIFI_DIRECT) == true
      ) {
        capabilities.add("wifi-direct-api-available")
      }
      if (context != null && isAndroidTv(context)) {
        capabilities.add("remote-control-focus")
        capabilities.add("leanback-launcher")
        capabilities.add("tv-receiver-mode")
      }
      capabilities
    }

    AsyncFunction("getChunkProtocol") {
      mapOf(
        "protocol" to "crossbeam-chunk-v3",
        "version" to chunkedProtocolVersion,
        "chunkSizeBytes" to transferChunkSize,
        "supportsChunkAck" to true,
        "supportsPause" to true,
        "supportsResume" to true,
        "supportsRetry" to false
      )
    }

    AsyncFunction("showIncomingNotification") { transferId: String, title: String, body: String ->
      postIncomingNotification(transferId, title, body)
    }

    AsyncFunction("dismissIncomingNotification") { transferId: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      NotificationManagerCompat.from(context).cancel(transferId, 2)
      true
    }

    AsyncFunction("startForegroundService") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      try {
        val intent = Intent(context, CrossBeamTransferService::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          context.startForegroundService(intent)
        } else {
          context.startService(intent)
        }
        true
      } catch (e: Exception) {
        false
      }
    }

    AsyncFunction("stopForegroundService") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      try {
        val intent = Intent(context, CrossBeamTransferService::class.java)
        context.stopService(intent)
        true
      } catch (e: Exception) {
        false
      }
    }

    AsyncFunction("getNativeActiveReceiptIds") { NativeReceiptHistory.activeIds() }
    AsyncFunction("getPendingIncomingRequests") { liveIncomingRequests() }
    AsyncFunction("isIncomingPending") { id: String -> isIncomingPending(id) }

    AsyncFunction("getAlwaysReady") {
      val context = runtimeContext() ?: throw IllegalStateException("App context unavailable")
      mapOf("enabled" to (isAndroidTv(context) && AlwaysReadyService.enabled(context)), "running" to AlwaysReadyService.running, "startOnBoot" to AlwaysReadyService.prefs(context).getBoolean("startOnBoot", false))
    }

    AsyncFunction("getTvApprovalOverlay") {
      val context = runtimeContext() ?: throw IllegalStateException("App context unavailable")
      mapOf("enabled" to AlwaysReadyService.prefs(context).getBoolean("approvalOverlay", false), "granted" to TvApprovalOverlay.allowed(context))
    }

    AsyncFunction("setTvApprovalOverlay") { enabled: Boolean ->
      val context = runtimeContext() ?: throw IllegalStateException("App context unavailable")
      require(isAndroidTv(context)) { "TV only" }
      check(AlwaysReadyService.prefs(context).edit().putBoolean("approvalOverlay", enabled).commit())
      if (enabled && !TvApprovalOverlay.allowed(context)) {
        val intent = Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try { context.startActivity(intent) }
        catch (error: Exception) {
          AlwaysReadyService.prefs(context).edit().putBoolean("approvalOverlay", false).apply()
          throw IllegalStateException("Display over other apps is not available on this TV", error)
        }
      } else if (!enabled) TvApprovalOverlay.dismiss()
      Unit
    }

    AsyncFunction("setAlwaysReadyBoot") { enabled: Boolean ->
      val context = runtimeContext() ?: throw IllegalStateException("App context unavailable")
      require(isAndroidTv(context) && (!enabled || AlwaysReadyService.enabled(context))) { "Enable Always Ready first" }
      check(AlwaysReadyService.prefs(context).edit().putBoolean("startOnBoot", enabled).commit()) { "Could not save boot preference" }
      Unit
    }

    AsyncFunction("setAlwaysReady") { enabled: Boolean, databasePath: String ->
      val context = runtimeContext() ?: throw IllegalStateException("App context unavailable")
      require(isAndroidTv(context)) { "Always Ready is TV only" }
      val prefs = AlwaysReadyService.prefs(context)
      if (enabled) {
        val file = File(if (databasePath.startsWith("file:")) Uri.parse(databasePath).path ?: "" else databasePath).canonicalFile
        val privateRoot = File(context.applicationInfo.dataDir).canonicalFile
        require(file.path.startsWith(privateRoot.path + File.separator) && file.name == "crossbeam.db" && file.isFile) {
          Log.w("CrossBeamNative", "Always Ready database validation failed: insidePrivateRoot=${file.path.startsWith(privateRoot.path + File.separator)}, correctName=${file.name == "crossbeam.db"}, exists=${file.isFile}")
          "Invalid trust database. Reopen CrossBeam and try enabling Always Ready in Settings."
        }
        android.database.sqlite.SQLiteDatabase.openDatabase(file.path, null, android.database.sqlite.SQLiteDatabase.OPEN_READONLY).use { db ->
          db.rawQuery("SELECT id, isTrusted, trustedFingerprint FROM devices LIMIT 0", null).use { cursor -> cursor.columnNames }
        }
        prefs.edit().putBoolean("enabled", true).putString("databasePath", file.path).commit()
        try { ContextCompat.startForegroundService(context, Intent(context, AlwaysReadyService::class.java)) }
        catch (error: Exception) { prefs.edit().putBoolean("enabled", false).commit(); throw error }
      } else {
        prefs.edit().putBoolean("enabled", false).putBoolean("startOnBoot", false).putBoolean("approvalOverlay", false).remove("databasePath").commit()
        context.stopService(Intent(context, AlwaysReadyService::class.java))
      }
      true
    }

    AsyncFunction("startDiscovery") {
      Log.i("CrossBeamNative", "startDiscovery invoked; active=$discoveryActive")
      discoveryActive = true
      startTransferServer()
      runCatching { registerLocalService() }.onFailure { Log.e("CrossBeamNative", "Failed to register local service", it) }
      runCatching { startNsdDiscovery() }.onFailure { Log.e("CrossBeamNative", "Failed to start NSD discovery", it) }
      runCatching {
        initWifiP2p()
        startWifiP2pDiscovery()
      }.onFailure { Log.w("CrossBeamNative", "Wi-Fi Direct discovery unavailable", it) }
      runCatching {
        startBleDiscovery()
      }.onFailure { Log.w("CrossBeamNative", "BLE discovery unavailable", it) }
      // Expo Modules must receive a bridge-compatible return value, not kotlin.Result.
      Unit
    }

    AsyncFunction("setDeviceProfile") { name: String?, photoUri: String?, visible: Boolean ->
      val context = runtimeContext() ?: throw IllegalStateException("App context is unavailable")
      context.getSharedPreferences("crossbeam", Context.MODE_PRIVATE).edit().apply {
        putString("profileName", name?.trim()?.takeIf { it.isNotEmpty() })
        putString("profilePhotoUri", photoUri)
        putBoolean("profileVisible", visible)
      }.apply()

      if (registrationListener != null) {
        refreshLocalServiceWhenUnregistered = true
        unregisterLocalService()
      } else if (discoveryActive && localServiceName != null) {
        registerLocalService()
      }

      val service = wifiP2pService
      val manager = wifiP2pManager
      val channel = wifiP2pChannel
      if (service != null && manager != null && channel != null) {
        manager.removeLocalService(channel, service, object : WifiP2pManager.ActionListener {
          override fun onSuccess() {
            if (wifiP2pService === service) wifiP2pService = null
            startWifiP2pDiscovery()
          }

          override fun onFailure(reason: Int) {
            Log.w("CrossBeamNative", "Could not refresh Wi-Fi Direct profile: $reason")
            if (wifiP2pService === service) wifiP2pService = null
            startWifiP2pDiscovery()
          }
        })
      }
    }

    AsyncFunction("stopDiscovery") {
      if (AlwaysReadyService.running && runtimeContext()?.let { AlwaysReadyService.enabled(it) } == true) return@AsyncFunction Unit
      discoveryActive = false
      refreshLocalServiceWhenUnregistered = false
      stopWifiP2pDiscovery()
      stopNsdDiscovery()
      unregisterLocalService()
      stopTransferServer()
      stopBleDiscovery()
      releaseMulticastLock()
    }

    AsyncFunction("openTransferFile") { uriString: String, mimeType: String? ->
      val context = runtimeContext() ?: throw IllegalStateException("App context is unavailable")
      val uri = Uri.parse(uriString)
      require(uri.scheme == "content") { "Invalid file URI" }
      val view = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(uri, context.contentResolver.getType(uri) ?: mimeType ?: "application/octet-stream")
        clipData = ClipData.newRawUri("CrossBeam file", uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(view)
    }

    AsyncFunction("playIncomingTransferSound") {
      val context = runtimeContext() ?: throw IllegalStateException("App context is unavailable")
      val uri = android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_NOTIFICATION)
      val ringtone = android.media.RingtoneManager.getRingtone(context, uri)
      ringtone?.play()
      Unit
    }

    AsyncFunction("openReceivedDirectory") { savedUri: String ->
      val context = runtimeContext() ?: throw IllegalStateException("App context is unavailable")
      val root = "${Environment.DIRECTORY_DOWNLOADS}/CrossBeam"
      val uri = Uri.parse(savedUri)
      val relative = if (Build.VERSION.SDK_INT >= 29 && uri.scheme == "content" && uri.authority == "media") {
        context.contentResolver.query(uri, arrayOf(MediaStore.MediaColumns.RELATIVE_PATH), null, null, null)?.use { cursor ->
          if (cursor.moveToFirst()) cursor.getString(0)?.trimEnd('/') else null
        }
      } else if (uri.scheme == "file" || uri.scheme == null) {
        val parent = File(uri.path ?: savedUri).canonicalFile.parentFile
        val base = Environment.getExternalStorageDirectory().canonicalFile
        parent?.absolutePath?.takeIf { it.startsWith(base.absolutePath + "/") }?.removePrefix(base.absolutePath + "/")
      } else null
      val folder = relative?.takeIf { it == root || it.startsWith(root + "/") } ?: root
      require(folder.split('/').none { it == ".." || it == "." }) { "Invalid folder" }
      val directoryUri = android.provider.DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", "primary:$folder")
      val view = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(directoryUri, android.provider.DocumentsContract.Document.MIME_TYPE_DIR)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      try {
        context.startActivity(view)
      } catch (_: android.content.ActivityNotFoundException) {
        val picker = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
          addCategory(Intent.CATEGORY_OPENABLE)
          type = "*/*"
          if (Build.VERSION.SDK_INT >= 26) putExtra(android.provider.DocumentsContract.EXTRA_INITIAL_URI, directoryUri)
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(picker)
      }
      Unit
    }

    AsyncFunction("isTransferRouteMetered") { peerId: String ->
      val context = runtimeContext() ?: throw IllegalStateException("App context is unavailable")
      val connectivity = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
      val host = resolvePeer(peerId)?.get("host") as? String
      val route = host?.let { findLanNetwork(connectivity, InetAddress.getByName(it)) }
      val capabilities = route?.let { connectivity.getNetworkCapabilities(it) }
      if (capabilities == null) connectivity.isActiveNetworkMetered
      else !capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED)
    }

    AsyncFunction("getDiscoveredPeers") {
      visiblePeers()
    }

    AsyncFunction("getPairingPayload") {
      val context = runtimeContext() ?: throw IllegalStateException("App context is unavailable")
      startTransferServer()
      val host = debugEmulatorPairingHost(context) ?: localIpv4Address()
        ?: throw IllegalStateException("Connect this device to the local network before creating a pairing code")
      val (token, remainingMs) = issuePairingCode()
      mapOf(
        "scheme" to "crossbeam-pair",
        "version" to 1,
        "id" to getOrCreateDeviceKey(context),
        "deviceKey" to getOrCreateDeviceKey(context),
        "name" to getFriendlyDeviceName(context),
        "platform" to localPlatform(context),
        "host" to host,
        "port" to (serverSocket?.localPort ?: transferPort),
        "expiresAt" to (System.currentTimeMillis() + remainingMs),
        "expiresInMs" to remainingMs,
        "token" to token
      )
    }

    AsyncFunction("addQrPeer") { payload: Map<String, Any?> ->
      require(payload["scheme"] == "crossbeam-pair" && (payload["version"] as? Number)?.toInt() == 1) {
        "Unsupported pairing code"
      }
      val context = runtimeContext() ?: throw IllegalStateException("App context is unavailable")
      val id = payload["id"] as? String ?: throw IllegalArgumentException("Pairing code is missing a device ID")
      val deviceKey = payload["deviceKey"] as? String ?: id
      require(transferIdPattern.matches(deviceKey) && deviceKey != getOrCreateDeviceKey(context)) {
        "Pairing code has an invalid device ID"
      }
      val host = payload["host"] as? String ?: throw IllegalArgumentException("Pairing code is missing an endpoint")
      val port = (payload["port"] as? Number)?.toInt()
      require(port == transferPort && isOnLinkIpv4(host)) {
        "Connect both devices to the same local network to use this pairing code"
      }
      val token = payload["token"]
      val expiresAt = if (token == null) {
        val legacyExpiry = (payload["expiresAt"] as? Number)?.toLong() ?: 0L
        require(legacyExpiry > System.currentTimeMillis()) { "This pairing code has expired" }
        legacyExpiry
      } else {
        require(token is String && pairingTokenPattern.matches(token)) { "Invalid pairing code" }
        System.currentTimeMillis() + confirmPairingCode(context, host, transferPort, deviceKey, token)
      }
      val peer = mapOf<String, Any?>(
        "id" to id,
        "deviceKey" to deviceKey,
        "name" to ((payload["name"] as? String) ?: "CrossBeam device"),
        "platform" to ((payload["platform"] as? String) ?: "android"),
        "connection" to "local-network",
        "host" to host,
        "port" to port,
        "availability" to "ready",
        "isTransferReady" to true,
        "statusMessage" to "Added with QR code",
        "qrExpiresAt" to expiresAt,
        "isTrusted" to false,
        "lastSeenAt" to System.currentTimeMillis()
      )
      upsertPeer(peer)
    }

    AsyncFunction("connectToWifiDirectPeer") { peerId: String ->
      connectWifiDirectPeer(peerId)
    }

    AsyncFunction("disconnectWifiDirect") {
      disconnectWifiDirectGroup()
    }

    AsyncFunction("cleanupPartialTransfers") { maxAgeMs: Long ->
      cleanupPartialTransfers(maxAgeMs)
    }

    AsyncFunction("respondToIncomingTransfer") { transferId: String, accepted: Boolean ->
      onNotificationAction(transferId, accepted)
    }

    // Called from native BroadcastReceiver to handle notification action without JS
    // This delegates to the same approval flow used by JS responders.
    AsyncFunction("_noop_for_receiver") {
      // placeholder to ensure module exports exist for the receiver path
      true
    }

    AsyncFunction("sendFiles") { request: Map<String, Any?> ->
      val peerId = request["peerId"] as? String
        ?: throw IllegalArgumentException("Missing peerId")
      @Suppress("UNCHECKED_CAST")
      val files = request["files"] as? List<Map<String, Any?>>
        ?: throw IllegalArgumentException("Missing files")
      val transferId = (request["transferId"] as? String) ?: UUID.randomUUID().toString()
      require(transferIdPattern.matches(transferId)) { "Invalid transfer ID" }
      require(files.size in 1..maxFileCount) { "Choose between 1 and $maxFileCount files" }
      val peer = resolvePeer(peerId)
      val canonicalId = peer?.get("id") as? String ?: peerId
      val preferWifiDirect = request["preferWifiDirect"] == true
      require(peer != null || hasNearbyDirectPeer(canonicalId)) { "Peer is not transfer-ready" }
      sendFilesToPeer(transferId, canonicalId, peer, files, preferWifiDirect)
      mapOf("transferId" to transferId)
    }

    AsyncFunction("cancelTransfer") { transferId: String ->
      val socket = activeSockets[transferId]
      if (socket != null) {
        cancelledTransfers.add(transferId)
        pendingIncomingApprovals[transferId]?.complete(false)
        socket.close()
      }
    }

    AsyncFunction("pauseTransfer") { transferId: String ->
      pausedTransfers.add(transferId)
      emitTransfer(transferId, "unknown-peer", null, 0, 1, "paused", null)
    }

    AsyncFunction("resumeTransfer") { transferId: String ->
      pausedTransfers.remove(transferId)
      // Resume logic: In this simple implementation, the user should re-trigger 
      // the send, and the existing offset logic handles the rest.
      // However, for an active socket, we can just let it spin or signal it.
      emitTransfer(transferId, "unknown-peer", null, 0, 1, "in-progress", null)
    }

    // Phase B: Authentication & Security (Keystore)
    AsyncFunction("storeSecureValue") { alias: String, value: String ->
      val key = getOrCreateSecretKey(alias)
      val cipher = Cipher.getInstance(AES_MODE)
      cipher.init(Cipher.ENCRYPT_MODE, key)
      val iv = cipher.iv
      val encryption = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
      
      val combined = ByteArray(iv.size + encryption.size)
      System.arraycopy(iv, 0, combined, 0, iv.size)
      System.arraycopy(encryption, 0, combined, iv.size, encryption.size)
      
      Base64.encodeToString(combined, Base64.DEFAULT)
    }

    AsyncFunction("retrieveSecureValue") { alias: String, encryptedValue: String ->
      val key = getSecretKey(alias) ?: throw Exception("Key not found")
      val combined = Base64.decode(encryptedValue, Base64.DEFAULT)
      
      val ivSize = 12 // GCM default IV size
      val iv = combined.sliceArray(0 until ivSize)
      val encryption = combined.sliceArray(ivSize until combined.size)
      
      val cipher = Cipher.getInstance(AES_MODE)
      val spec = GCMParameterSpec(128, iv)
      cipher.init(Cipher.DECRYPT_MODE, key, spec)
      
      val decrypted = cipher.doFinal(encryption)
      String(decrypted, Charsets.UTF_8)
    }
    }
  }
}
