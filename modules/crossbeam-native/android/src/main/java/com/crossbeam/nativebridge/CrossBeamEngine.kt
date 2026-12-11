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
import android.media.MediaScannerConnection
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.Environment
import android.os.SystemClock
import android.util.Log
import androidx.core.content.ContextCompat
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
import java.util.concurrent.atomic.AtomicBoolean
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

internal object CrossBeamEngine {
  @Volatile private var application: Context? = null
  @Volatile private var eventOwner: Any? = null
  @Volatile private var eventSink: ((String, Map<String, Any?>) -> Unit)? = null

  @Synchronized fun initialize(context: Context) {
    application = context.applicationContext
    val manager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
    bluetoothAdapter = manager?.adapter
    runCatching { bleAdvertiser = bluetoothAdapter?.bluetoothLeAdvertiser; bleScanner = bluetoothAdapter?.bluetoothLeScanner }
  }

  /** Shared discovery entry point for the full app and lightweight Android entry points. */
  @Synchronized internal fun startDiscovery() {
    val context = runtimeContext() ?: return
    discoveryActive = true
    startTransferServer()
    runCatching { registerLocalService() }
      .onFailure { Log.e("CrossBeamNative", "Failed to register local service", it) }
    runCatching { startNsdDiscovery() }
      .onFailure { Log.e("CrossBeamNative", "Failed to start NSD discovery", it) }
    runCatching { initWifiP2p(); startWifiP2pDiscovery() }
      .onFailure { Log.w("CrossBeamNative", "Wi-Fi Direct discovery unavailable", it) }
    runCatching { startBleDiscovery() }
      .onFailure { Log.w("CrossBeamNative", "BLE discovery unavailable", it) }
  }

  @Synchronized fun attach(owner: Any, context: Context, sink: (String, Map<String, Any?>) -> Unit) {
    initialize(context)
    eventOwner = owner
    eventSink = sink
    tvForeground = true
  }

  @Synchronized fun detach(owner: Any) {
    if (eventOwner !== owner) return
    eventSink = null
    eventOwner = null
    tvForeground = false
    runtimeContext()?.let { TvApprovalOverlay.refresh(it) }
    if (!AlwaysReadyService.running) shutdown()
  }

  @Synchronized fun startServiceReceiver(context: Context) {
    initialize(context)
    startTransferServer()
    discoveryActive = true
    registerLocalService()
    // Keep Android TV discoverable for router-free phone-to-TV transfers while
    // the always-ready receiver service is active, not only while the UI is open.
    runCatching {
      initWifiP2p()
      startWifiP2pDiscovery()
    }.onFailure { Log.w("CrossBeamNative", "Wi-Fi Direct TV receiver advertisement unavailable", it) }
  }

  @Synchronized fun stopServiceReceiver() {
    if (eventOwner == null || !tvForeground) shutdown()
  }

  @Synchronized private fun shutdown() {
    discoveryActive = false
    refreshLocalServiceWhenUnregistered = false
    runCatching { stopWifiP2pDiscovery() }
    runCatching { stopNsdDiscovery() }
    runCatching { unregisterLocalService() }
    runCatching { stopTransferServer() }
    runCatching { stopBleDiscovery() }
    runCatching { releaseMulticastLock() }
    pendingIncomingApprovals.values.forEach { it.complete(false) }
    activeSockets.values.forEach { runCatching { it.close() } }
  }

  private fun sendEvent(name: String, payload: Map<String, Any?>) {
    runCatching { eventSink?.invoke(name, payload) }
      .onFailure { Log.w("CrossBeamNative", "Could not deliver event $name", it) }
  }
  internal var wifiP2pManager: WifiP2pManager? = null
  internal var wifiP2pChannel: WifiP2pManager.Channel? = null
  private var wifiP2pReceiver: BroadcastReceiver? = null
  @Volatile private var wifiP2pDiscoveryRequested = false
  private val wifiP2pRetryScheduled = AtomicBoolean(false)
  internal var wifiP2pService: WifiP2pDnsSdServiceInfo? = null
  private var wifiP2pServiceRequest: WifiP2pDnsSdServiceRequest? = null
  private val wifiDirectPeers = ConcurrentHashMap<String, Map<String, Any?>>()
  private val wifiDirectEndpoints = ConcurrentHashMap<String, Map<String, Any?>>()
  @Volatile private var wifiP2pConnectionLatch: CountDownLatch? = null
  @Volatile private var wifiP2pTargetPeerId: String? = null
  @Volatile private var wifiP2pConnectionError: String? = null
  private val wifiDirectReversePort = 53_546
  @Volatile private var wifiDirectReverseServer: ServerSocket? = null
  @Volatile private var wifiDirectReverseSocket: Socket? = null
  private val wifiDirectReverseClientConnecting = AtomicBoolean(false)
  private val wifiP2pIntentFilter = IntentFilter().apply {
    addAction(WifiP2pManager.WIFI_P2P_STATE_CHANGED_ACTION)
    addAction(WifiP2pManager.WIFI_P2P_PEERS_CHANGED_ACTION)
    addAction(WifiP2pManager.WIFI_P2P_CONNECTION_CHANGED_ACTION)
    addAction(WifiP2pManager.WIFI_P2P_THIS_DEVICE_CHANGED_ACTION)
  }
  private val KEYSTORE_PROVIDER = "AndroidKeyStore"
  internal val AES_MODE = "AES/GCM/NoPadding"
  private val peers = ConcurrentHashMap<String, Map<String, Any?>>()
  private var discoveryListener: NsdManager.DiscoveryListener? = null
  @Volatile internal var registrationListener: NsdManager.RegistrationListener? = null
  @Volatile internal var refreshLocalServiceWhenUnregistered = false
  @Volatile internal var discoveryActive = false
  @Volatile internal var tvForeground = false
  private val alwaysReadyIncoming = ConcurrentHashMap.newKeySet<String>()
  private val incomingSenderNames = ConcurrentHashMap<String, String>()
  private var multicastLock: WifiManager.MulticastLock? = null
  internal var serverSocket: ServerSocket? = null
  private var serverThread: Thread? = null
  internal var localServiceName: String? = null
  internal val activeSockets = ConcurrentHashMap<String, Socket>()
  private val activeTransferCount = AtomicInteger(0)
  private val incomingSlot = Semaphore(1)
  private val outgoingSlot = Semaphore(1)
  internal val cancelledTransfers = ConcurrentHashMap.newKeySet<String>()
  internal val pausedTransfers = ConcurrentHashMap.newKeySet<String>()
  internal val pendingIncomingApprovals = ConcurrentHashMap<String, CompletableFuture<Boolean>>()
  private val pendingRequestDetails = ConcurrentHashMap<String, Map<String, Any?>>()
  internal fun liveIncomingRequests(): List<Map<String, Any?>> = pendingRequestDetails.values.filter { (it["transferId"] as? String)?.let { id -> pendingIncomingApprovals[id]?.isDone == false } == true }
  internal fun isIncomingPending(id: String): Boolean = pendingIncomingApprovals[id]?.isDone == false
  private val serviceType = "_crossbeam._tcp."
  private val protocolMagic = "CROSSBEAM1"
  private val authenticatedProtocolMagic = "CROSSBEAM_AUTH1"
  private val pairingProbeMagic = "CROSSBEAM_QR1"
  private val profilePhotoProtocolMagic = "CROSSBEAM_PROFILE_PHOTO1"
  private val profilePhotoFetches = ConcurrentHashMap.newKeySet<String>()
  private val pairingLifetimeMs = 600_000
  private val pairingRenewalLeadMs = 10_000
  internal val pairingTokenPattern = Regex("[a-f0-9]{32}")
  private val pairingCodesLock = Any()
  private data class LocalPairingCode(val token: String, val expiresAtElapsed: Long)
  private var currentPairingCode: LocalPairingCode? = null
  private var previousPairingCode: LocalPairingCode? = null
  internal val chunkedProtocolVersion = 3
  internal val transferChunkSize = 1024 * 1024
  internal val transferPort = 53_545
  private val DEFAULT_BUFFER_SIZE = 8192
  private val socketConnectTimeoutMs = 10_000
  private val socketReadTimeoutMs = 150_000
  private val headerTimeoutMs = 10_000
  private val progressEventIntervalMs = 125L
  internal val transferIdPattern = Regex("[A-Za-z0-9_-]{1,128}")
  internal val maxFileCount = 100
  private val maxFileSize = 100L * 1024L * 1024L * 1024L
  private val maxBatchSize = 200L * 1024L * 1024L * 1024L

  // BLE State
  internal var bluetoothAdapter: BluetoothAdapter? = null
  internal var bleAdvertiser: BluetoothLeAdvertiser? = null
  internal var bleScanner: BluetoothLeScanner? = null
  private val bleServiceUuid = UUID.fromString("63626561-6d2d-7032-702d-646973636f76") // "cbeam-p2p-discov"
  private var bleAdvertiseCallback: AdvertiseCallback? = null
  private var bleScanCallback: ScanCallback? = null
  private var localDeviceKey: String? = null

  internal fun runtimeContext(): Context? = application

  @Synchronized
  internal fun getOrCreateDeviceKey(context: Context): String {
    localDeviceKey?.let { return it }
    val prefs = context.getSharedPreferences("crossbeam", Context.MODE_PRIVATE)
    val stored = prefs.getString("deviceKey", null)?.takeIf { it.isNotBlank() }
    if (stored != null) {
      localDeviceKey = stored
      return stored
    }
    val generated = UUID.randomUUID().toString().replace("-", "").take(12)
    prefs.edit().putString("deviceKey", generated).apply()
    localDeviceKey = generated
    return generated
  }

  internal fun getFriendlyDeviceName(context: Context): String {
    val profile = context.getSharedPreferences("crossbeam", Context.MODE_PRIVATE)
    if (profile.getBoolean("profileVisible", false)) {
      profile.getString("profileName", null)
        ?.trim()
        ?.takeIf { it.isNotEmpty() }
        ?.let { return it.take(60) }
    }
    if (hasBluetoothConnectPermission(context)) {
      bluetoothAdapter?.name?.takeIf { it.isNotBlank() }?.let { return it }
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N_MR1) {
      val settingsName = android.provider.Settings.Global.getString(
        context.contentResolver,
        android.provider.Settings.Global.DEVICE_NAME
      )
      if (!settingsName.isNullOrBlank()) return settingsName
    }
    return Build.MODEL?.takeIf { it.isNotBlank() }
      ?: Build.DEVICE?.takeIf { it.isNotBlank() }
      ?: "CrossBeam Device"
  }

  private fun profileAttributes(context: Context): Map<String, String> {
    val prefs = context.getSharedPreferences("crossbeam", Context.MODE_PRIVATE)
    if (!prefs.getBoolean("profileVisible", false)) {
      Log.d("CrossBeamNative", "Skipping profile photo advertisement: profile hidden")
      return emptyMap()
    }
    val photoUri = prefs.getString("profilePhotoUri", null)
    if (photoUri == null) {
      Log.w("CrossBeamNative", "Skipping profile photo advertisement: no photo URI")
      return emptyMap()
    }
    val encodedPhoto = readProfilePhotoThumbnail(context, photoUri)
    if (encodedPhoto == null) {
      Log.w("CrossBeamNative", "Could not prepare selected profile photo for discovery")
      return emptyMap()
    }
    Log.d("CrossBeamNative", "Prepared profile photo payload (${encodedPhoto.length} base64 chars)")
    return encodedPhoto.chunked(220).take(6).mapIndexed { index, chunk ->
      "avatar$index" to chunk
    }.toMap()
  }

  private fun readProfilePhotoThumbnail(context: Context, uriString: String): String? {
    return try {
      val uri = Uri.parse(uriString)
      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      context.contentResolver.openInputStream(uri)?.use {
        BitmapFactory.decodeStream(it, null, bounds)
      }
      if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
        Log.w("CrossBeamNative", "Selected profile photo could not be decoded (empty image bounds)")
        return null
      }

      val sampleSize = max(1, max(bounds.outWidth, bounds.outHeight) / 256)
      val decoded = context.contentResolver.openInputStream(uri)?.use {
        BitmapFactory.decodeStream(
          it,
          null,
          BitmapFactory.Options().apply { inSampleSize = sampleSize },
        )
      } ?: run {
        Log.w("CrossBeamNative", "Selected profile photo could not be decoded")
        return null
      }

      val cropSize = minOf(decoded.width, decoded.height)
      val cropped = Bitmap.createBitmap(
        decoded,
        (decoded.width - cropSize) / 2,
        (decoded.height - cropSize) / 2,
        cropSize,
        cropSize,
      )
      val output = ByteArrayOutputStream()
      var thumbnail: Bitmap? = null
      var encoded = byteArrayOf()
      var selectedSize = 0
      var selectedQuality = 0
      for (size in listOf(40, 32, 24, 16)) {
        val candidate = Bitmap.createScaledBitmap(cropped, size, size, true)
        var quality = 55
        do {
          output.reset()
          candidate.compress(Bitmap.CompressFormat.JPEG, quality, output)
          quality -= 5
        } while (output.size() > 860 && quality >= 10)
        val accepted = output.size() <= 860
        if (accepted) {
          encoded = output.toByteArray()
          selectedSize = size
          selectedQuality = quality + 5
        }
        candidate.recycle()
        if (accepted) break
      }
      if (encoded.isEmpty()) {
        Log.w("CrossBeamNative", "Profile photo thumbnail exceeds discovery payload limit (${output.size()} bytes)")
        return null
      }
      Log.i("CrossBeamNative", "Encoded profile photo preview ${selectedSize}x${selectedSize} JPEG quality=$selectedQuality bytes=${encoded.size}")
      android.util.Base64.encodeToString(encoded, android.util.Base64.NO_WRAP)
    } catch (error: Exception) {
      Log.w("CrossBeamNative", "Could not create profile photo thumbnail", error)
      null
    }
  }

  private fun readFullProfilePhoto(context: Context): ByteArray? {
    val prefs = context.getSharedPreferences("crossbeam", Context.MODE_PRIVATE)
    if (!prefs.getBoolean("profileVisible", false)) return null
    val photoUri = prefs.getString("profilePhotoUri", null) ?: return null
    return try {
      val uri = Uri.parse(photoUri)
      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
      if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null

      val sampleSize = max(1, max(bounds.outWidth, bounds.outHeight) / 512)
      val decoded = context.contentResolver.openInputStream(uri)?.use {
        BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sampleSize })
      } ?: return null
      val cropSize = minOf(decoded.width, decoded.height)
      val cropped = Bitmap.createBitmap(
        decoded,
        (decoded.width - cropSize) / 2,
        (decoded.height - cropSize) / 2,
        cropSize,
        cropSize,
      )
      val outputSize = minOf(cropSize, 256)
      val photo = if (cropped.width == outputSize) cropped else
        Bitmap.createScaledBitmap(cropped, outputSize, outputSize, true)
      val output = ByteArrayOutputStream()
      photo.compress(Bitmap.CompressFormat.JPEG, 88, output)
      if (photo !== cropped) photo.recycle()
      if (cropped !== decoded) cropped.recycle()
      decoded.recycle()
      output.toByteArray().takeIf { it.isNotEmpty() && it.size <= 512 * 1024 }
    } catch (error: Exception) {
      Log.w("CrossBeamNative", "Could not prepare full profile photo", error)
      null
    }
  }

  private fun requestFullProfilePhoto(peerId: String, host: String, port: Int) {
    if (!profilePhotoFetches.add(peerId)) return
    thread(name = "CrossBeamProfilePhoto") {
      try {
        Socket().use { socket ->
          socket.connect(InetSocketAddress(host, port), 3_000)
          socket.soTimeout = 5_000
          socket.tcpNoDelay = true
          val output = DataOutputStream(BufferedOutputStream(socket.getOutputStream()))
          output.writeUTF(profilePhotoProtocolMagic)
          output.flush()
          val input = DataInputStream(BufferedInputStream(socket.getInputStream()))
          val size = input.readInt()
          if (size !in 1..(512 * 1024)) return@thread
          val photo = ByteArray(size)
          input.readFully(photo)
          val current = peers[peerId] ?: return@thread
          val encoded = android.util.Base64.encodeToString(photo, android.util.Base64.NO_WRAP)
          upsertPeer(current + mapOf("profilePhoto" to encoded, "lastSeenAt" to System.currentTimeMillis()))
          Log.i("CrossBeamNative", "Loaded full profile photo for $peerId (${photo.size} bytes)")
        }
      } catch (error: Exception) {
        Log.w("CrossBeamNative", "Could not load full profile photo for $peerId", error)
      } finally {
        profilePhotoFetches.remove(peerId)
      }
    }
  }

  private fun profilePhotoFromAttributes(attributes: Map<String, *>): String? {
    val chunks = (0..5).mapNotNull { index ->
      when (val value = attributes["avatar$index"]) {
        is ByteArray -> value.toString(Charsets.UTF_8)
        is String -> value
        else -> null
      }
    }
    val photo = chunks.takeIf { it.isNotEmpty() }?.joinToString("") ?: run {
      if (attributes.keys.any { it.startsWith("avatar") }) {
        Log.w("CrossBeamNative", "Received profile photo attributes with unsupported values")
      }
      return null
    }
    val validPhoto = photo.takeIf {
      it.length <= 1150 && Regex("^[A-Za-z0-9+/]*={0,2}$").matches(it)
    }
    if (validPhoto == null) {
      Log.w("CrossBeamNative", "Received malformed profile photo payload (${photo.length} chars)")
    } else {
      Log.d("CrossBeamNative", "Received profile photo payload (${validPhoto.length} base64 chars)")
    }
    return validPhoto
  }

  private fun canonicalPeerId(deviceKey: String) = "peer-$deviceKey"

  // Installation-scoped signing identity. Never use a discovery ID or IP as
  // proof of identity. The private key is non-exportable in Android Keystore.
  @Synchronized
  private fun senderIdentity(): java.security.KeyPair {
    val alias = "crossbeam-sender-signing-v1"
    val store = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
    val entry = store.getEntry(alias, null) as? KeyStore.PrivateKeyEntry
    if (entry != null) return java.security.KeyPair(entry.certificate.publicKey, entry.privateKey)
    return java.security.KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, KEYSTORE_PROVIDER).apply {
      initialize(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_SIGN or KeyProperties.PURPOSE_VERIFY)
        .setAlgorithmParameterSpec(java.security.spec.ECGenParameterSpec("secp256r1"))
        .setDigests(KeyProperties.DIGEST_SHA256).build())
    }.generateKeyPair()
  }

  private fun identityTranscript(nonce: ByteArray, transferId: String, deviceKey: String, name: String,
    platform: String, headers: List<IncomingFileHeader>): ByteArray {
    val buffer = ByteArrayOutputStream()
    DataOutputStream(buffer).use { out ->
      out.writeUTF(authenticatedProtocolMagic)
      out.write(nonce)
      out.writeUTF(transferId)
      out.writeUTF(deviceKey)
      out.writeUTF(name)
      out.writeUTF(platform)
      out.writeInt(headers.size)
      headers.forEach { header ->
        out.writeUTF(header.name)
        out.writeUTF(header.mimeType)
        out.writeLong(header.size)
        out.writeUTF(header.checksum)
      }
    }
    return buffer.toByteArray()
  }

  private fun readBoundedBytes(input: DataInputStream, maxLength: Int): ByteArray {
    val length = input.readInt()
    require(length in 1..maxLength) { "Invalid sender identity field" }
    return ByteArray(length).also { input.readFully(it) }
  }

  internal fun issuePairingCode(): Pair<String, Int> = synchronized(pairingCodesLock) {
    val now = SystemClock.elapsedRealtime()
    val current = currentPairingCode
    if (current != null && current.expiresAtElapsed - now > pairingRenewalLeadMs) {
      return@synchronized current.token to (current.expiresAtElapsed - now).toInt()
    }
    previousPairingCode = current?.takeIf { it.expiresAtElapsed > now }
    val token = UUID.randomUUID().toString().replace("-", "")
    currentPairingCode = LocalPairingCode(token, now + pairingLifetimeMs)
    token to pairingLifetimeMs
  }

  private fun pairingMillisecondsRemaining(token: String): Int = synchronized(pairingCodesLock) {
    val now = SystemClock.elapsedRealtime()
    val matching = listOfNotNull(currentPairingCode, previousPairingCode).find { it.token == token }
    ((matching?.expiresAtElapsed ?: now) - now).coerceAtLeast(0).toInt()
  }

  internal fun confirmPairingCode(context: Context, host: String, port: Int, key: String, token: String): Int {
    val address = InetAddress.getByName(host)
    val remaining = try {
      Socket().use { socket ->
        val connectivity = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        findLanNetwork(connectivity, address)?.bindSocket(socket)
        socket.connect(InetSocketAddress(address, port), 3_000)
        socket.soTimeout = 3_000
        val output = DataOutputStream(socket.getOutputStream())
        output.writeUTF(pairingProbeMagic)
        output.writeUTF(key)
        output.writeUTF(token)
        output.flush()
        DataInputStream(socket.getInputStream()).readInt()
      }
    } catch (error: IOException) {
      throw IllegalStateException("Couldn't reach this device on the local network", error)
    }
    require(remaining in 1..pairingLifetimeMs) { "This pairing code has expired. Scan the new code." }
    return remaining
  }

  private fun isPoorPeerName(name: String?): Boolean {
    if (name.isNullOrBlank()) return true
    if (name == "Unknown BLE Peer") return true
    if (Regex("^(\\d{1,3}\\.){3}\\d{1,3}$").matches(name)) return true
    if (name.startsWith("ble-") || name.startsWith("peer-")) return true
    return false
  }

  private fun bestPeerName(primary: String?, fallback: String?): String {
    if (!isPoorPeerName(primary)) return primary!!
    if (!isPoorPeerName(fallback)) return fallback!!
    return primary?.takeIf { it.isNotBlank() }
      ?: fallback?.takeIf { it.isNotBlank() }
      ?: "Nearby Device"
  }

  private fun deviceKeyFromServiceName(serviceName: String): String? {
    if (!serviceName.startsWith("CrossBeam-")) return null
    return serviceName.removePrefix("CrossBeam-").takeIf { it.isNotBlank() }
  }

  private fun hasTransferEndpoint(peer: Map<String, Any?>): Boolean {
    val expiry = peer["qrExpiresAt"] as? Long
    if (expiry != null && expiry <= System.currentTimeMillis()) return false
    val host = peer["host"] as? String
    val port = peer["port"] as? Number
    return !host.isNullOrBlank() && port != null && port.toInt() > 0
  }

  private fun isWifiDirectKey(deviceKey: String): Boolean = deviceKey.startsWith("wifi-")

  private fun routeRank(peer: Map<String, Any?>): Int {
    val endpointBonus = if (hasTransferEndpoint(peer)) 10 else 0
    return endpointBonus + when (peer["connection"] as? String) {
      "local-network" -> 4
      "wifi-direct" -> 3
      "multipeer" -> 2
      else -> 1
    }
  }

  private fun peerConnections(peer: Map<String, Any?>): Set<String> {
    val advertised = (peer["availableConnections"] as? List<*>)
      ?.mapNotNull { it as? String }
      ?.toSet()
      ?: emptySet()
    val connection = peer["connection"] as? String
    return if (connection != null) advertised + connection else advertised
  }

  private fun mergePeerMaps(a: Map<String, Any?>, b: Map<String, Any?>): Map<String, Any?> {
    // A successfully probed QR endpoint is stronger evidence of reachability
    // than an advertised LAN endpoint (particularly for TV emulators).
    val aVerifiedQr = a["qrExpiresAt"] != null && hasTransferEndpoint(a)
    val bVerifiedQr = b["qrExpiresAt"] != null && hasTransferEndpoint(b)
    val transferPeer = when {
      aVerifiedQr && !bVerifiedQr -> a
      bVerifiedQr && !aVerifiedQr -> b
      routeRank(b) > routeRank(a) -> b
      else -> a
    }
    val other = if (transferPeer == b) a else b
    val deviceKey = listOfNotNull(a["deviceKey"] as? String, b["deviceKey"] as? String)
      .firstOrNull { !isWifiDirectKey(it) }
      ?: (transferPeer["deviceKey"] as? String)
      ?: (other["deviceKey"] as? String)
      ?: transferPeer["id"] as String
    val connections = (peerConnections(a) + peerConnections(b)).sortedByDescending {
      when (it) {
        "local-network" -> 4
        "wifi-direct" -> 3
        "multipeer" -> 2
        else -> 1
      }
    }

    return mapOf(
      "id" to canonicalPeerId(deviceKey),
      "deviceKey" to deviceKey,
      "name" to bestPeerName(transferPeer["name"] as? String, other["name"] as? String),
      "profilePhoto" to listOfNotNull(
        transferPeer["profilePhoto"] as? String,
        other["profilePhoto"] as? String,
      ).maxByOrNull { it.length },
      "platform" to (transferPeer["platform"] ?: other["platform"] ?: "android"),
      "connection" to (transferPeer["connection"] ?: "ble"),
      "availableConnections" to connections,
      "host" to transferPeer["host"],
      "port" to transferPeer["port"],
      "qrExpiresAt" to transferPeer["qrExpiresAt"],
      "wifiDirectAddress" to (transferPeer["wifiDirectAddress"] ?: other["wifiDirectAddress"]),
      "availability" to if (hasTransferEndpoint(transferPeer)) "ready" else
        (transferPeer["availability"] ?: other["availability"] ?: "discovered"),
      "isTransferReady" to hasTransferEndpoint(transferPeer),
      "statusMessage" to (transferPeer["statusMessage"] ?: other["statusMessage"]),
      "isTrusted" to false,
      "lastSeenAt" to max(
        (transferPeer["lastSeenAt"] as? Number)?.toLong() ?: 0L,
        (other["lastSeenAt"] as? Number)?.toLong() ?: 0L
      )
    )
  }

  private fun findPeerByDeviceKey(deviceKey: String): Map<String, Any?>? =
    peers.values.firstOrNull { (it["deviceKey"] as? String) == deviceKey }

  // Names and NSD instance suffixes can change while a profile is refreshed.
  // Reject our persistent identity and our own listening socket independently.
  private fun isSelfPeer(peer: Map<String, Any?>): Boolean {
    val context = runtimeContext() ?: return false
    val ownKey = getOrCreateDeviceKey(context)
    val key = peer["deviceKey"] as? String
    val id = peer["id"] as? String
    if (key == ownKey || id == canonicalPeerId(ownKey) || id == ownKey) return true
    val host = peer["host"] as? String ?: return false
    val port = (peer["port"] as? Number)?.toInt() ?: return false
    if (port != transferPort) return false
    return runCatching {
      val address = InetAddress.getByName(host)
      address.isLoopbackAddress || address.isAnyLocalAddress ||
        NetworkInterface.getNetworkInterfaces().toList().any { network ->
          network.isUp && network.inetAddresses.toList().any { it == address }
        }
    }.getOrDefault(false)
  }

  internal fun upsertPeer(incoming: Map<String, Any?>): Map<String, Any?> {
    val deviceKey = incoming["deviceKey"] as? String ?: incoming["id"] as String
    val id = canonicalPeerId(deviceKey)
    val normalized = incoming + mapOf(
      "id" to id,
      "deviceKey" to deviceKey,
      "availableConnections" to peerConnections(incoming).toList()
    )
    if (isSelfPeer(normalized)) {
      if (peers.remove(id) != null) sendEvent("onPeerLost", mapOf("id" to id))
      Log.d("CrossBeamNative", "Ignoring local receiver discovered as $id")
      return normalized
    }
    val peer = peers.compute(id) { _, existing ->
      if (existing == null) normalized else mergePeerMaps(normalized, existing)
    } ?: normalized
    sendEvent("onPeerFound", peer)
    return peer
  }

  internal fun visiblePeers(): List<Map<String, Any?>> {
    val grouped = peers.values.filter {
      !isSelfPeer(it) && (it["qrExpiresAt"] == null || hasTransferEndpoint(it)) &&
        (it["connection"] != "wifi-direct" || hasTransferEndpoint(it) || hasNearbyDirectPeer(it["id"] as String))
    }
      .groupBy { it["deviceKey"] as? String ?: it["id"] as String }
    return grouped.values.map { group ->
      group.reduce { acc, peer -> mergePeerMaps(acc, peer) }
    }.map { peer ->
      val id = peer["id"] as String
      if (peer["connection"] != "wifi-direct" && !hasNearbyDirectPeer(id) && !wifiDirectEndpoints.containsKey(id)) {
        peer - "wifiDirectAddress" + ("availableConnections" to (peerConnections(peer) - "wifi-direct").toList())
      } else {
        peer
      }
    }
  }

  internal fun hasNearbyDirectPeer(peerId: String): Boolean {
    val lastSeen = (wifiDirectPeers[peerId]?.get("lastSeenAt") as? Number)?.toLong() ?: return false
    return System.currentTimeMillis() - lastSeen < 60_000L
  }

  internal fun resolvePeer(peerId: String): Map<String, Any?>? {
    wifiDirectEndpoints[peerId]?.takeIf { it["preconnectedSocket"] is Socket }?.let { return it }
    peers[peerId]?.let { peer ->
      if (isSelfPeer(peer)) return null
      if (hasTransferEndpoint(peer)) return peer
      val deviceKey = peer["deviceKey"] as? String ?: return null
      return findPeerByDeviceKey(deviceKey)?.takeIf { !isSelfPeer(it) && hasTransferEndpoint(it) }
    }

    val deviceKey = when {
      peerId.startsWith("peer-") -> peerId.removePrefix("peer-")
      peerId.startsWith("ble-") -> peerId.removePrefix("ble-")
      else -> deviceKeyFromServiceName(peerId) ?: peerId
    }

    if (!deviceKey.isNullOrBlank()) {
      findPeerByDeviceKey(deviceKey)?.takeIf { !isSelfPeer(it) && hasTransferEndpoint(it) }?.let { return it }
    }

    return peers.values.firstOrNull { it["id"] == peerId && !isSelfPeer(it) && hasTransferEndpoint(it) }
  }

  private fun parseBleDeviceKey(result: ScanResult): String? {
    val serviceData = result.scanRecord?.getServiceData(ParcelUuid(bleServiceUuid))
    return serviceData?.toString(Charsets.UTF_8)?.takeIf { it.isNotBlank() }
  }

  private fun parseBleDeviceName(result: ScanResult): String? {
    result.scanRecord?.deviceName?.takeIf { !isPoorPeerName(it) }?.let { return it }
    result.device.name?.takeIf { !isPoorPeerName(it) }?.let { return it }
    return null
  }

  internal fun postIncomingNotification(
    transferId: String,
    title: String,
    body: String,
  ): Boolean {
    val context = runtimeContext() ?: return false
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) return false
    if (pendingIncomingApprovals[transferId]?.isDone != false) return false
    val channelId = "incoming-transfers"
    val notificationManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      ?: return false
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val existingChannel = notificationManager.getNotificationChannel(channelId)
      if (existingChannel?.importance == NotificationManager.IMPORTANCE_NONE) {
        return true
      }
      if (existingChannel == null) {
        val channel = NotificationChannel(
          channelId,
          NativeLanguage.text(context, R.string.cb_lang_incoming),
          NotificationManager.IMPORTANCE_HIGH
        ).apply {
          vibrationPattern = longArrayOf(0, 250, 180, 250)
          enableVibration(true)
        }
        notificationManager.createNotificationChannel(channel)
      }
    }

    val acceptIntent = Intent(context, NotificationActionReceiver::class.java).apply {
      action = "com.crossbeam.ACTION_ACCEPT_TRANSFER"
      data = Uri.parse("crossbeam://incoming/$transferId")
      putExtra("transferId", transferId)
      putExtra("action", "accept")
    }
    val rejectIntent = Intent(context, NotificationActionReceiver::class.java).apply {
      action = "com.crossbeam.ACTION_REJECT_TRANSFER"
      data = Uri.parse("crossbeam://incoming/$transferId")
      putExtra("transferId", transferId)
      putExtra("action", "reject")
    }

    val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE else PendingIntent.FLAG_UPDATE_CURRENT
    val acceptPending = PendingIntent.getBroadcast(context, transferId.hashCode(), acceptIntent, flags)
    val rejectPending = PendingIntent.getBroadcast(context, transferId.hashCode() xor 0x1, rejectIntent, flags)

    val builder = NotificationCompat.Builder(context, channelId)
      .setContentTitle(title)
      .setContentText(body)
      .setSmallIcon(android.R.drawable.stat_sys_upload)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setAutoCancel(true)
      .addAction(0, NativeLanguage.text(context, R.string.cb_lang_accept), acceptPending)
      .addAction(0, NativeLanguage.text(context, R.string.cb_lang_reject), rejectPending)

    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      builder.setDefaults(Notification.DEFAULT_SOUND or Notification.DEFAULT_VIBRATE)
    }
    val launch = context.packageManager.getLeanbackLaunchIntentForPackage(context.packageName)
      ?: context.packageManager.getLaunchIntentForPackage(context.packageName)
    if (launch != null) builder.setContentIntent(PendingIntent.getActivity(context, transferId.hashCode(), launch, flags))
    NotificationManagerCompat.from(context).notify(transferId, 2, builder.build())
    return true
  }

  // Instance-level handler invoked by companion when receiver receives an action
  // Not exposed to JS directly.
  // (keeps access to pendingIncomingApprovals map)
  internal fun onNotificationAction(transferId: String, accepted: Boolean) {
    pendingIncomingApprovals[transferId]?.complete(accepted)
  }

  internal fun getOrCreateSecretKey(alias: String): SecretKey {
    val keyStore = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
    if (keyStore.containsAlias(alias)) {
      return (keyStore.getEntry(alias, null) as KeyStore.SecretKeyEntry).secretKey
    }

    val keyGenerator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE_PROVIDER)
    val spec = KeyGenParameterSpec.Builder(
      alias,
      KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
    )
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setRandomizedEncryptionRequired(true)
      .build()

    keyGenerator.init(spec)
    return keyGenerator.generateKey()
  }

  internal fun getSecretKey(alias: String): SecretKey? {
    val keyStore = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
    if (!keyStore.containsAlias(alias)) return null
    return (keyStore.getEntry(alias, null) as KeyStore.SecretKeyEntry).secretKey
  }

  internal fun isAndroidTv(context: Context): Boolean {
    val mode = context.resources.configuration.uiMode and Configuration.UI_MODE_TYPE_MASK
    return mode == Configuration.UI_MODE_TYPE_TELEVISION
  }

  internal fun localPlatform(context: Context): String =
    if (isAndroidTv(context)) "android-tv" else "android"

  private fun resolvePeerDisplayName(peerId: String): String {
    peers.values.firstOrNull { (it["host"] as? String) == peerId }?.let { peer ->
      (peer["name"] as? String)?.takeIf { !isPoorPeerName(it) }?.let { return it }
    }
    return if (isPoorPeerName(peerId)) "Nearby Device" else peerId
  }

  @Synchronized
  private fun beginForegroundTransfer(context: Context) {
    if (activeTransferCount.incrementAndGet() != 1) return
    val intent = Intent(context, CrossBeamTransferService::class.java)
    runCatching { ContextCompat.startForegroundService(context, intent) }
      .onFailure { Log.w("CrossBeamNative", "Foreground transfer service unavailable", it) }
  }

  @Synchronized
  private fun endForegroundTransfer(context: Context) {
    if (activeTransferCount.decrementAndGet() == 0) {
      context.stopService(Intent(context, CrossBeamTransferService::class.java))
    }
  }

  private fun isNativeTrusted(context: Context, key: String?, fingerprint: String?): Boolean {
    if (key == null || fingerprint == null || !Regex("[a-f0-9]{64}").matches(fingerprint)) return false
    val path = AlwaysReadyService.prefs(context).getString("databasePath", null) ?: return false
    return runCatching {
      android.database.sqlite.SQLiteDatabase.openDatabase(path, null, android.database.sqlite.SQLiteDatabase.OPEN_READONLY).use { db ->
        db.rawQuery("SELECT 1 FROM devices WHERE id = ? AND isTrusted = 1 AND trustedFingerprint = ? LIMIT 1", arrayOf("peer-$key", fingerprint)).use { it.moveToFirst() }
      }
    }.getOrDefault(false)
  }

  private fun emitIncomingTransferRequest(
    transferId: String,
    peerId: String,
    fileNames: List<String>,
    sizeBytes: Long,
    verifiedDeviceKey: String? = null,
    verifiedFingerprint: String? = null,
    verifiedName: String? = null,
    verifiedPlatform: String? = null
  ) {
    val payload = mapOf(
        "transferId" to transferId,
        "peerId" to peerId,
        "peerName" to (verifiedName ?: resolvePeerDisplayName(peerId)),
        "verifiedDeviceKey" to verifiedDeviceKey,
        "verifiedFingerprint" to verifiedFingerprint,
        "verifiedPlatform" to verifiedPlatform,
        "fileNames" to fileNames,
        "sizeBytes" to sizeBytes,
        "requestedAt" to System.currentTimeMillis()
      )
    if (alwaysReadyIncoming.contains(transferId)) pendingRequestDetails[transferId] = payload
    sendEvent("onIncomingTransferRequest", payload)
  }

  private fun inferPeerPlatform(name: String?, fallback: String = "android"): String {
    val normalized = name?.lowercase() ?: return fallback
    return if (
      normalized.contains("tv") ||
      normalized.contains("shield") ||
      normalized.contains("chromecast") ||
      normalized.contains("living room")
    ) {
      "android-tv"
    } else {
      fallback
    }
  }

  private fun hasPermission(context: Context, permission: String): Boolean =
    ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED

  private fun hasBluetoothScanPermission(context: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
      hasPermission(context, Manifest.permission.BLUETOOTH_SCAN)

  private fun hasBluetoothConnectPermission(context: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
      hasPermission(context, Manifest.permission.BLUETOOTH_CONNECT)

  private fun hasBluetoothAdvertisePermission(context: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
      hasPermission(context, Manifest.permission.BLUETOOTH_ADVERTISE)

  private fun hasNearbyWifiPermission(context: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
      hasPermission(context, Manifest.permission.NEARBY_WIFI_DEVICES)

  private fun acquireMulticastLock(context: Context) {
    if (multicastLock?.isHeld == true) return
    val wifiManager =
      context.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager ?: return
    multicastLock = wifiManager.createMulticastLock("CrossBeamNsd").apply {
      setReferenceCounted(false)
      acquire()
    }
  }

  internal fun releaseMulticastLock() {
    try {
      if (multicastLock?.isHeld == true) multicastLock?.release()
    } catch (_: Exception) {
    } finally {
      multicastLock = null
    }
  }

  @Synchronized
  internal fun initWifiP2p() {
    val context = runtimeContext() ?: return
    if (wifiP2pManager != null && wifiP2pChannel != null) return
    if (!context.packageManager.hasSystemFeature(PackageManager.FEATURE_WIFI_DIRECT)) {
      sendEvent("onWiFiDirectConnectionChanged", mapOf(
        "available" to false,
        "error" to "This device does not support Wi-Fi Direct"
      ))
      return
    }
    if (!hasNearbyWifiPermission(context)) {
      sendEvent("onWiFiDirectConnectionChanged", mapOf(
        "available" to false,
        "error" to "Allow Nearby Wi-Fi permission to use direct sharing"
      ))
      return
    }

    val manager = context.getSystemService(Context.WIFI_P2P_SERVICE) as? WifiP2pManager
      ?: throw IllegalStateException("Android Wi-Fi Direct service is unavailable")
    wifiP2pManager = manager
    wifiP2pChannel = manager.initialize(context, context.mainLooper, object : WifiP2pManager.ChannelListener {
      override fun onChannelDisconnected() {
        Log.w("CrossBeamNative", "Wi-Fi Direct channel disconnected; attempting recovery")
        synchronized(this@CrossBeamEngine) {
          wifiP2pChannel = null
          wifiP2pManager = null
        }
        runCatching {
          initWifiP2p()
          if (wifiP2pDiscoveryRequested) startWifiP2pDiscovery()
        }.onFailure {
          Log.e("CrossBeamNative", "Could not recover Wi-Fi Direct channel", it)
          sendEvent("onWiFiDirectConnectionChanged", mapOf(
            "available" to false,
            "error" to "Wi-Fi Direct temporarily unavailable. Restart device discovery."
          ))
        }
      }
    })

    if (wifiP2pReceiver == null) wifiP2pReceiver = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
          WifiP2pManager.WIFI_P2P_STATE_CHANGED_ACTION -> {
            val enabled = intent.getIntExtra(
              WifiP2pManager.EXTRA_WIFI_STATE,
              WifiP2pManager.WIFI_P2P_STATE_DISABLED
            ) == WifiP2pManager.WIFI_P2P_STATE_ENABLED
            if (!enabled) {
              wifiP2pService = null
              wifiP2pServiceRequest = null
              clearWifiDirectRoutes()
              forgetWifiDirectPeers()
              wifiP2pConnectionError = "Turn on the Wi-Fi radio to use router-free sharing. Internet is not required."
              wifiP2pConnectionLatch?.countDown()
              sendEvent("onWiFiDirectConnectionChanged", mapOf(
                "available" to true,
                "wifiEnabled" to false,
                "error" to wifiP2pConnectionError
              ))
            } else {
              sendEvent("onWiFiDirectConnectionChanged", mapOf(
                "available" to true,
                "wifiEnabled" to true,
                "error" to null
              ))
              if (wifiP2pDiscoveryRequested) {
                runCatching { startWifiP2pDiscovery() }
                  .onFailure { Log.w("CrossBeamNative", "Could not resume Wi-Fi Direct discovery", it) }
              }
            }
          }
          WifiP2pManager.WIFI_P2P_PEERS_CHANGED_ACTION -> {
            if (!hasNearbyWifiPermission(context)) return
            wifiP2pManager?.requestPeers(wifiP2pChannel) { peerList ->
              val visibleAddresses = peerList.deviceList
                .filter { it.status != WifiP2pDevice.FAILED && it.status != WifiP2pDevice.UNAVAILABLE }
                .mapTo(HashSet()) { it.deviceAddress }
              val confirmed = wifiDirectPeers.entries.mapNotNull { (id, peer) ->
                val address = peer["wifiDirectAddress"] as? String ?: return@mapNotNull null
                if (address !in visibleAddresses) return@mapNotNull null
                val refreshed = peer + ("lastSeenAt" to System.currentTimeMillis())
                if (!wifiDirectPeers.replace(id, peer, refreshed)) return@mapNotNull null
                refreshed
              }
              sendEvent("onWiFiDirectPeersChanged", mapOf("peers" to confirmed))
            }
          }
          WifiP2pManager.WIFI_P2P_CONNECTION_CHANGED_ACTION -> {
            wifiP2pManager?.requestConnectionInfo(wifiP2pChannel) { info ->
              val targetId = wifiP2pTargetPeerId
              if (info.groupFormed && targetId != null) {
                if (info.isGroupOwner) {
                  val latch = wifiP2pConnectionLatch
                  if (latch != null) {
                    runCatching { startWifiDirectReverseListener(targetId, latch) }
                      .onFailure {
                        wifiP2pConnectionError = "Could not prepare the direct receiver connection: ${it.message}"
                        latch.countDown()
                      }
                  }
                } else {
                  wifiP2pManager?.requestGroupInfo(wifiP2pChannel) { group ->
                    if (wifiP2pTargetPeerId != targetId) return@requestGroupInfo
                    val peer = wifiDirectPeers[targetId]
                    val expectedAddress = peer?.get("wifiDirectAddress") as? String
                    val address = info.groupOwnerAddress?.hostAddress
                    if (peer != null && address != null && expectedAddress != null &&
                      expectedAddress.equals(group?.owner?.deviceAddress, ignoreCase = true)
                    ) {
                      val ready = peer + mapOf(
                        "host" to address,
                        "port" to transferPort,
                        "availability" to "ready",
                        "isTransferReady" to true,
                        "statusMessage" to "Connected over Wi-Fi Direct",
                        "lastSeenAt" to System.currentTimeMillis()
                      )
                      wifiDirectEndpoints[targetId] = ready
                      upsertPeer(ready)
                    } else {
                      wifiP2pConnectionError = "Wi-Fi Direct connected to a different device"
                    }
                    wifiP2pConnectionLatch?.countDown()
                  }
                }
              } else if (info.groupFormed && targetId == null && !info.isGroupOwner && isAndroidTv(context)) {
                val groupOwnerHost = info.groupOwnerAddress?.hostAddress
                if (!groupOwnerHost.isNullOrBlank() && wifiDirectReverseClientConnecting.compareAndSet(false, true)) {
                  thread(name = "CrossBeamTvReverseTransfer", isDaemon = true) {
                    var socket: Socket? = null
                    try {
                      val address = InetAddress.getByName(groupOwnerHost)
                      val connectivity = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
                      var connected: Socket? = null
                      var lastError: Exception? = null
                      for (attempt in 0 until 6) {
                        val candidate = Socket()
                        socket = candidate
                        try {
                          findLanNetwork(connectivity, address)?.let { network ->
                            runCatching { network.bindSocket(candidate) }
                              .onFailure { Log.w("CrossBeamNative", "Could not bind TV reverse socket to Wi-Fi Direct", it) }
                          }
                          candidate.connect(InetSocketAddress(address, wifiDirectReversePort), 3_000)
                          connected = candidate
                          break
                        } catch (error: Exception) {
                          lastError = error
                          runCatching { candidate.close() }
                          socket = null
                          if (attempt < 5) Thread.sleep(350)
                        }
                      }
                      val client = connected ?: throw (lastError ?: IOException("Phone transfer endpoint did not respond"))
                      client.soTimeout = socketReadTimeoutMs
                      client.tcpNoDelay = true
                      if (!incomingSlot.tryAcquire()) throw IOException("Another incoming transfer is already active")
                      socket = null
                      thread(name = "CrossBeamTvReverseReceiver", isDaemon = true) {
                        try { receiveFilesFromPeer(client) }
                        finally {
                          incomingSlot.release()
                          wifiDirectReverseClientConnecting.set(false)
                        }
                      }
                    } catch (error: Exception) {
                      Log.w("CrossBeamNative", "TV could not open the phone-owned Wi-Fi Direct transfer channel", error)
                      runCatching { socket?.close() }
                      wifiDirectReverseClientConnecting.set(false)
                    }
                  }
                }
              } else if (!info.groupFormed) {
                wifiDirectReverseClientConnecting.set(false)
                clearWifiDirectRoutes()
              }
              sendEvent(
                "onWiFiDirectConnectionChanged",
                mapOf(
                  "groupFormed" to info.groupFormed,
                  "isGroupOwner" to info.isGroupOwner,
                  "groupOwnerHost" to info.groupOwnerAddress?.hostAddress,
                  "error" to wifiP2pConnectionError
                )
              )
            }
          }
        }
      }
    }
    val receiver = wifiP2pReceiver
    if (receiver != null) {
      runCatching { ContextCompat.registerReceiver(
        context,
        receiver,
        wifiP2pIntentFilter,
        ContextCompat.RECEIVER_NOT_EXPORTED
      ) }.onFailure { Log.w("CrossBeamNative", "Wi-Fi Direct receiver registration failed", it) }
    }
  }

  private fun scheduleWifiP2pDiscoveryRetry(channel: WifiP2pManager.Channel, reason: Int) {
    if (reason != WifiP2pManager.BUSY && reason != WifiP2pManager.NO_SERVICE_REQUESTS) return
    if (!wifiP2pRetryScheduled.compareAndSet(false, true)) return
    val context = runtimeContext()
    if (context == null) {
      wifiP2pRetryScheduled.set(false)
      return
    }
    Handler(context.mainLooper).postDelayed({
      wifiP2pRetryScheduled.set(false)
      if (wifiP2pDiscoveryRequested && wifiP2pChannel === channel) {
        runCatching { startWifiP2pDiscovery() }
          .onFailure { Log.w("CrossBeamNative", "Wi-Fi Direct discovery retry failed", it) }
      }
    }, 1_500L)
  }

  internal fun startWifiP2pDiscovery() {
    wifiP2pDiscoveryRequested = true
    val context = runtimeContext() ?: return
    val manager = wifiP2pManager ?: return
    val channel = wifiP2pChannel ?: return
    if (!hasNearbyWifiPermission(context)) return
    val ownKey = getOrCreateDeviceKey(context)
    val type = serviceType.trimEnd('.')

    manager.setDnsSdResponseListeners(channel, { _, _, _ -> }, { domain, record, device ->
      if (wifiP2pChannel !== channel || !domain.trimEnd('.').endsWith(".$type.local", ignoreCase = true)) {
        return@setDnsSdResponseListeners
      }
      val key = record["deviceKey"]?.takeIf { transferIdPattern.matches(it) && it != ownKey }
        ?: return@setDnsSdResponseListeners
      val address = device.deviceAddress.takeIf { !it.isNullOrBlank() } ?: return@setDnsSdResponseListeners
      val id = canonicalPeerId(key)
      val name = bestPeerName(record["deviceName"], device.deviceName)
      val peer = mapOf<String, Any?>(
        "id" to id,
        "deviceKey" to key,
        "name" to name,
        "profilePhoto" to profilePhotoFromAttributes(record),
        "platform" to (record["platform"] ?: inferPeerPlatform(name)),
        "connection" to "wifi-direct",
        "wifiDirectAddress" to address,
        "availability" to "discovered",
        "isTransferReady" to false,
        "statusMessage" to "Available over Wi-Fi Direct",
        "lastSeenAt" to System.currentTimeMillis()
      )
      wifiDirectPeers[id] = peer
      upsertPeer(peer)
    })

    if (wifiP2pService == null) {
      val local = WifiP2pDnsSdServiceInfo.newInstance(
        "CrossBeam-$ownKey", type,
        mapOf(
          "deviceKey" to ownKey,
          "deviceName" to getFriendlyDeviceName(context).take(60),
          "platform" to localPlatform(context)
        ) + profileAttributes(context)
      )
      wifiP2pService = local
      manager.addLocalService(channel, local, object : WifiP2pManager.ActionListener {
        override fun onSuccess() = Unit
        override fun onFailure(reason: Int) {
          if (wifiP2pService === local) wifiP2pService = null
          Log.w("CrossBeamNative", "Wi-Fi Direct service advertisement failed: $reason")
          scheduleWifiP2pDiscoveryRetry(channel, reason)
        }
      })
    }

    val discover = {
      if (wifiP2pChannel === channel) {
        manager.discoverServices(channel, object : WifiP2pManager.ActionListener {
          override fun onSuccess() = Unit
          override fun onFailure(reason: Int) {
            Log.w("CrossBeamNative", "Wi-Fi Direct service discovery failed: $reason")
            scheduleWifiP2pDiscoveryRetry(channel, reason)
          }
        })
      }
    }
    if (wifiP2pServiceRequest == null) {
      val request = WifiP2pDnsSdServiceRequest.newInstance(type)
      wifiP2pServiceRequest = request
      manager.addServiceRequest(channel, request, object : WifiP2pManager.ActionListener {
        override fun onSuccess() = discover()
        override fun onFailure(reason: Int) {
          if (wifiP2pServiceRequest === request) wifiP2pServiceRequest = null
          Log.w("CrossBeamNative", "Wi-Fi Direct service request failed: $reason")
          scheduleWifiP2pDiscoveryRetry(channel, reason)
        }
      })
    } else {
      discover()
    }
  }

  internal fun stopWifiP2pDiscovery() {
    wifiP2pDiscoveryRequested = false
    val manager = wifiP2pManager
    val channel = wifiP2pChannel
    wifiP2pChannel = null
    if (manager != null && channel != null) {
      wifiP2pServiceRequest?.let { runCatching { manager.removeServiceRequest(channel, it, null) } }
      wifiP2pService?.let { runCatching { manager.removeLocalService(channel, it, null) } }
      runCatching { manager.stopPeerDiscovery(channel, null) }
    }
    wifiP2pServiceRequest = null
    wifiP2pService = null
    clearWifiDirectRoutes()
    forgetWifiDirectPeers()

    val context = runtimeContext()
    wifiP2pReceiver?.let { if (context != null) runCatching { context.unregisterReceiver(it) } }
    wifiP2pReceiver = null
    wifiP2pManager = null
  }

  private fun forgetWifiDirectPeers() {
    wifiDirectPeers.clear()
    peers.forEach { (id, peer) ->
      if ("wifi-direct" !in peerConnections(peer)) return@forEach
      val routes = peerConnections(peer) - "wifi-direct"
      if (peer["connection"] == "wifi-direct") {
        if (peers.remove(id, peer)) sendEvent("onPeerLost", mapOf("id" to id))
      } else {
        val remaining = peer - "wifiDirectAddress" + ("availableConnections" to routes.toList())
        if (peers.replace(id, peer, remaining)) sendEvent("onPeerFound", remaining)
      }
    }
  }

  private val wifiDirectConnectLock = Any()

  internal fun connectWifiDirectPeer(
    peerId: String,
    preferPhoneGroupOwner: Boolean = true,
    preferFiveGhz: Boolean = true
  ): Map<String, Any?> = synchronized(wifiDirectConnectLock) {
    val context = runtimeContext() ?: throw IllegalStateException("Android context is unavailable")
    if (!hasNearbyWifiPermission(context)) {
      throw SecurityException("Nearby Wi-Fi permission is required")
    }
    initWifiP2p()
    val manager = wifiP2pManager ?: throw IllegalStateException("Wi-Fi Direct is unavailable")
    val channel = wifiP2pChannel ?: throw IllegalStateException("Wi-Fi Direct channel is unavailable")
    wifiDirectEndpoints[peerId]?.let { return@synchronized it }
    val peer = wifiDirectPeers[peerId]?.takeIf { hasNearbyDirectPeer(peerId) }
      ?: throw IllegalArgumentException("Wi-Fi Direct peer is no longer available")
    val address = peer["wifiDirectAddress"] as? String
      ?: throw IllegalArgumentException("Wi-Fi Direct address is unavailable")

    wifiP2pConnectionError = null
    wifiP2pTargetPeerId = peerId
    val latch = CountDownLatch(1)
    wifiP2pConnectionLatch = latch
    upsertPeer(
      peer.toMutableMap().apply {
        put("availability", "connecting")
        put("isTransferReady", false)
        put("statusMessage", "Negotiating Wi-Fi Direct connection")
        put("lastSeenAt", System.currentTimeMillis())
      }
    )

    val requestPhoneAsGroupOwner =
      preferPhoneGroupOwner && peer["platform"] == "android-tv" && !isAndroidTv(context)
    // Prefer the phone as Group Owner for phone-to-TV transfers. The TV
    // connects back to the phone's reverse socket; phone-to-phone keeps
    // Android's balanced/default role negotiation.
    val config = if (
      requestPhoneAsGroupOwner &&
      preferFiveGhz &&
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
    ) {
      // groupOwnerBand is read-only on WifiP2pConfig. Android 10+ exposes
      // the operating-band setter through its Builder API instead.
      WifiP2pConfig.Builder()
        .setDeviceAddress(android.net.MacAddress.fromString(address))
        .setGroupOperatingBand(WifiP2pConfig.GROUP_OWNER_BAND_5GHZ)
        .build()
        .apply { groupOwnerIntent = 15 }
    } else {
      WifiP2pConfig().apply {
        deviceAddress = address
        groupOwnerIntent = if (requestPhoneAsGroupOwner) 15 else 0
      }
    }
    manager.connect(channel, config, object : WifiP2pManager.ActionListener {
      override fun onSuccess() = Unit
      override fun onFailure(reason: Int) {
        wifiP2pConnectionError = "Wi-Fi Direct connection failed ($reason)"
        latch.countDown()
      }
    })

    val completed = latch.await(35, TimeUnit.SECONDS)
    wifiP2pConnectionLatch = null
    if (!completed) {
      wifiP2pConnectionError = "Wi-Fi Direct connection timed out"
      manager.cancelConnect(channel, null)
    }
    val connected = wifiDirectEndpoints[peerId]
    if (connected != null && wifiP2pConnectionError == null) return@synchronized connected

    val message = wifiP2pConnectionError ?: "Wi-Fi Direct peer did not expose a transfer endpoint"
    // Always remove a partially negotiated group on failure. Group formation can
    // complete just after cancelConnect() reports/appears to time out.
    disconnectWifiDirectGroup()
    if (requestPhoneAsGroupOwner) {
      try { Thread.sleep(500) } catch (_: InterruptedException) { Thread.currentThread().interrupt() }
      if (preferFiveGhz && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        Log.w("CrossBeamNative", "5 GHz phone-owned Wi-Fi Direct did not complete; retrying phone ownership on the automatic band")
        return@synchronized connectWifiDirectPeer(peerId, true, false)
      }
      Log.w("CrossBeamNative", "Phone-owned Wi-Fi Direct did not complete; retrying with TV as Group Owner")
      return@synchronized connectWifiDirectPeer(peerId, false, false)
    }
    if (!completed) {
      thread(name = "CrossBeamP2pLateGroupCleanup", isDaemon = true) {
        try { Thread.sleep(1_200) } catch (_: InterruptedException) { Thread.currentThread().interrupt() }
        if (wifiP2pTargetPeerId == null) {
          val currentManager = wifiP2pManager
          val currentChannel = wifiP2pChannel
          if (currentManager != null && currentChannel != null) {
            currentManager.removeGroup(currentChannel, object : WifiP2pManager.ActionListener {
              override fun onSuccess() = Unit
              override fun onFailure(reason: Int) {
                Log.d("CrossBeamNative", "Late Wi-Fi Direct group cleanup returned $reason")
              }
            })
          }
        }
      }
    }
    wifiP2pTargetPeerId = null
    upsertPeer(
      peer.toMutableMap().apply {
        put("availability", "discovered")
        put("isTransferReady", false)
        put("statusMessage", message)
        put("lastSeenAt", System.currentTimeMillis())
      }
    )
    throw IllegalStateException(message)
  }

  internal fun disconnectWifiDirectGroup() {
    val manager = wifiP2pManager ?: return
    val channel = wifiP2pChannel ?: return
    manager.removeGroup(channel, object : WifiP2pManager.ActionListener {
      override fun onSuccess() = Unit
      override fun onFailure(reason: Int) {
        Log.w("CrossBeamNative", "Failed to remove Wi-Fi Direct group: $reason")
      }
    })
    runCatching { wifiDirectReverseServer?.close() }
    wifiDirectReverseServer = null
    runCatching { wifiDirectReverseSocket?.close() }
    wifiDirectReverseSocket = null
    wifiDirectTargetPeerCleanup()
    wifiP2pTargetPeerId = null
    wifiP2pConnectionError = null
    clearWifiDirectRoutes()
  }

  private fun wifiDirectTargetPeerCleanup() {
    wifiDirectReverseClientConnecting.set(false)
  }

  private fun startWifiDirectReverseListener(peerId: String, latch: CountDownLatch) {
    if (wifiDirectReverseServer?.isClosed == false) return
    runCatching { wifiDirectReverseServer?.close() }
    val server = ServerSocket().apply {
      reuseAddress = true
      bind(InetSocketAddress(wifiDirectReversePort))
      soTimeout = 35_000
    }
    wifiDirectReverseServer = server
    thread(name = "CrossBeamPhoneReverseListener", isDaemon = true) {
      try {
        val socket = server.accept().apply {
          soTimeout = socketReadTimeoutMs
          tcpNoDelay = true
        }
        if (wifiP2pTargetPeerId != peerId || server !== wifiDirectReverseServer) {
          socket.close()
          return@thread
        }
        wifiDirectReverseSocket = socket
        val peer = wifiDirectPeers[peerId]
          ?: throw IOException("Wi-Fi Direct peer disappeared during reverse connection")
        val endpoint = peer + mapOf(
          "connection" to "wifi-direct",
          "wifiDirectReverse" to true,
          "host" to (socket.inetAddress.hostAddress ?: ""),
          "port" to wifiDirectReversePort,
          "preconnectedSocket" to socket,
          "availability" to "ready",
          "isTransferReady" to true,
          "statusMessage" to "Connected over phone-owned Wi-Fi Direct"
        )
        wifiDirectEndpoints[peerId] = endpoint
        upsertPeer(endpoint - "preconnectedSocket" - "wifiDirectReverse")
        // Keep the socket only in the internal route map; it is never emitted to JS.
        wifiDirectEndpoints[peerId] = endpoint
        latch.countDown()
      } catch (error: Exception) {
        if (wifiP2pTargetPeerId == peerId) {
          wifiP2pConnectionError = "TV did not connect to the phone-owned Wi-Fi Direct group: ${error.message}"
          latch.countDown()
        }
      } finally {
        runCatching { server.close() }
        if (wifiDirectReverseServer === server) wifiDirectReverseServer = null
      }
    }
  }

  private fun clearWifiDirectRoutes() {
    wifiDirectEndpoints.clear()
    peers.forEach { (id, peer) ->
      if (peer["connection"] != "wifi-direct" || !hasTransferEndpoint(peer)) return@forEach
      val downgraded = peer - setOf("host", "port") + mapOf(
        "availability" to "discovered",
        "isTransferReady" to false,
        "statusMessage" to "Available over Wi-Fi Direct"
      )
      if (peers.replace(id, peer, downgraded)) sendEvent("onPeerFound", downgraded)
    }
  }

  internal fun cleanupPartialTransfers(maxAgeMs: Long): Int {
    // Do not race an incoming transfer opening or writing its partial file.
    if (!incomingSlot.tryAcquire()) return 0
    try {
      val context = runtimeContext() ?: return 0
      val safeAge = max(maxAgeMs, 60_000L)
      val cutoff = System.currentTimeMillis() - safeAge
      val directory = File(context.filesDir, "crossbeam-partials")
      if (!directory.isDirectory) return 0
      var deleted = 0
      directory.listFiles()?.forEach { file ->
        if (file.isFile && file.name.endsWith(".crossbeam-part") && file.lastModified() < cutoff) {
          if (file.delete()) deleted += 1
        }
      }
      return deleted
    } finally {
      incomingSlot.release()
    }
  }
  @Synchronized
  internal fun startTransferServer() {
    if (serverSocket?.isClosed == false) return
    val socket = ServerSocket().apply {
      reuseAddress = true
      bind(InetSocketAddress(transferPort))
    }
    serverSocket = socket
    serverThread = thread(name = "CrossBeamTransferServer", isDaemon = true) {
      while (!socket.isClosed) {
        try {
          val client = socket.accept()
          if (!incomingSlot.tryAcquire()) {
            client.close()
            continue
          }
          thread(name = "CrossBeamIncomingTransfer", isDaemon = true) {
            try {
              receiveFilesFromPeer(client)
            } finally {
              incomingSlot.release()
            }
          }
        } catch (_: Exception) {
          if (!socket.isClosed) {
            // Keep the server alive for future connections.
          }
        }
      }
    }
  }

  internal fun isOnLinkIpv4(host: String): Boolean {
    val octets = host.split('.').mapNotNull { it.toIntOrNull()?.takeIf { value -> value in 0..255 } }
    if (octets.size != 4 || octets.joinToString(".") != host) return false
    val address = InetAddress.getByAddress(octets.map(Int::toByte).toByteArray())
    if (address.isAnyLocalAddress || address.isLoopbackAddress || address.isMulticastAddress) return false
    return NetworkInterface.getNetworkInterfaces().toList().any { network ->
      network.isUp && !network.isLoopback && network.interfaceAddresses.any { local ->
        local.address is Inet4Address && local.address != address && local.networkPrefixLength > 0 &&
          IpPrefix(local.address, local.networkPrefixLength.toInt()).contains(address)
      }
    }
  }

  internal fun findLanNetwork(connectivity: ConnectivityManager, address: InetAddress): Network? {
    val networks = listOfNotNull(connectivity.activeNetwork) + connectivity.allNetworks
    return networks.distinct().firstOrNull { network ->
      val capabilities = connectivity.getNetworkCapabilities(network) ?: return@firstOrNull false
      if (!capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) &&
        !capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) return@firstOrNull false
      connectivity.getLinkProperties(network)?.linkAddresses?.any { local ->
        local.address.javaClass == address.javaClass &&
          local.prefixLength > 0 && IpPrefix(local.address, local.prefixLength).contains(address)
      } == true
    }
  }

  // The emulator lives behind host NAT. An explicit developer-provided LAN
  // endpoint lets physical phones use a host TCP forward without weakening
  // the QR receiver's on-link address or token validation.
  internal fun debugEmulatorPairingHost(context: Context): String? {
    if (context.applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE == 0) return null
    if (Build.HARDWARE != "ranchu" && Build.HARDWARE != "goldfish") return null
    return runCatching {
      val config = File(context.filesDir, "debug-pairing-host")
      if (!config.isFile || config.length() !in 1L..64L) return@runCatching null
      val host = config.readText().trim()
      val octets = host.split('.').mapNotNull { it.toIntOrNull()?.takeIf { value -> value in 0..255 } }
      if (octets.size != 4 || octets.joinToString(".") != host) return@runCatching null
      val privateLan = octets[0] == 10 ||
        (octets[0] == 172 && octets[1] in 16..31) ||
        (octets[0] == 192 && octets[1] == 168)
      if (privateLan) host else null
    }.getOrNull()
  }

  internal fun localIpv4Address(): String? {
    val connectivity = runtimeContext()?.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
    if (connectivity != null) {
      val networks = listOfNotNull(connectivity.activeNetwork) + connectivity.allNetworks
      for (network in networks.distinct()) {
        val capabilities = connectivity.getNetworkCapabilities(network) ?: continue
        if (!capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) &&
          !capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) continue
        val address = connectivity.getLinkProperties(network)?.linkAddresses
          ?.map { it.address }
          ?.filterIsInstance<Inet4Address>()
          ?.firstOrNull { !it.isLoopbackAddress && !it.isLinkLocalAddress }
        if (address != null) return address.hostAddress
      }
    }
    return try {
      val interfaces = NetworkInterface.getNetworkInterfaces()
      while (interfaces.hasMoreElements()) {
        val networkInterface = interfaces.nextElement()
        if (!networkInterface.isUp || networkInterface.isLoopback) continue
        val addresses = networkInterface.inetAddresses
        while (addresses.hasMoreElements()) {
          val address = addresses.nextElement()
          if (!address.isLoopbackAddress && address.hostAddress?.contains(":") == false) {
            return address.hostAddress
          }
        }
      }
      null
    } catch (_: Exception) {
      null
    }
  }

  @Synchronized
  internal fun stopTransferServer() {
    try {
      serverSocket?.close()
    } catch (_: Exception) {
    } finally {
      serverSocket = null
      serverThread = null
    }
  }

  @Synchronized
  internal fun refreshReceiverAdvertisement() {
    val context = runtimeContext() ?: return
    if (!AlwaysReadyService.running || !AlwaysReadyService.enabled(context)) return
    runCatching {
      startTransferServer()
      discoveryActive = true
      if (registrationListener != null) {
        refreshLocalServiceWhenUnregistered = true
        unregisterLocalService()
      } else registerLocalService()
    }.onFailure { Log.w("CrossBeamNative", "Always Ready network recovery failed", it) }
  }

  @Synchronized
  internal fun registerLocalService() {
    if (registrationListener != null) return
    val context = runtimeContext() ?: return
    val port = serverSocket?.localPort ?: return
    acquireMulticastLock(context)
    val nsdManager = context.getSystemService(Context.NSD_SERVICE) as? NsdManager ?: return
    val deviceKey = getOrCreateDeviceKey(context)
    val friendlyName = getFriendlyDeviceName(context)
    val serviceName = "CrossBeam-$deviceKey"
    localServiceName = serviceName

    val serviceInfo = NsdServiceInfo().apply {
      this.serviceName = serviceName
      this.serviceType = this@CrossBeamEngine.serviceType
      this.port = port
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
        setAttribute("platform", localPlatform(context))
        setAttribute("deviceName", friendlyName.take(30))
        setAttribute("deviceKey", deviceKey)
        debugEmulatorPairingHost(context)?.let { setAttribute("debugLanHost", it) }
        profileAttributes(context).forEach { (key, value) ->
          setAttribute(key, value)
        }
      }
    }
    Log.i("CrossBeamNative", "Registering NSD service $serviceName with ${serviceInfo.attributes.size} TXT attributes")

    val listener = object : NsdManager.RegistrationListener {
      override fun onServiceRegistered(info: NsdServiceInfo) {
        if (registrationListener !== this) return
        localServiceName = info.serviceName
        Log.i("CrossBeamNative", "NSD service registered as ${info.serviceName}")
      }

      override fun onRegistrationFailed(info: NsdServiceInfo, errorCode: Int) {
        Log.e("CrossBeamNative", "NSD service registration failed: $errorCode")
        if (registrationListener === this) registrationListener = null
      }

      override fun onServiceUnregistered(info: NsdServiceInfo) {
        if (registrationListener !== this) return
        registrationListener = null
        if (refreshLocalServiceWhenUnregistered && discoveryActive) {
          refreshLocalServiceWhenUnregistered = false
          registerLocalService()
        }
      }

      override fun onUnregistrationFailed(info: NsdServiceInfo, errorCode: Int) {
        Log.e("CrossBeamNative", "NSD service unregistration failed: $errorCode")
        if (registrationListener !== this) return
        registrationListener = null
        if (refreshLocalServiceWhenUnregistered && discoveryActive) {
          refreshLocalServiceWhenUnregistered = false
          registerLocalService()
        }
      }
    }

    registrationListener = listener
    try { nsdManager.registerService(serviceInfo, NsdManager.PROTOCOL_DNS_SD, listener) }
    catch (error: Exception) { if (registrationListener === listener) registrationListener = null; throw error }
  }

  internal fun unregisterLocalService() {
    val context = runtimeContext() ?: return
    val listener = registrationListener ?: return
    val nsdManager = context.getSystemService(Context.NSD_SERVICE) as? NsdManager ?: return
    try {
      nsdManager.unregisterService(listener)
    } catch (_: IllegalArgumentException) {
      if (registrationListener === listener) registrationListener = null
      if (refreshLocalServiceWhenUnregistered && discoveryActive) {
        refreshLocalServiceWhenUnregistered = false
        registerLocalService()
      }
    }
  }

  internal fun startNsdDiscovery() {
    if (discoveryListener != null) return

    val context = runtimeContext() ?: return
    acquireMulticastLock(context)
    val nsdManager = context.getSystemService(Context.NSD_SERVICE) as? NsdManager ?: return

    val listener = object : NsdManager.DiscoveryListener {
      override fun onStartDiscoveryFailed(serviceType: String?, errorCode: Int) {
        Log.e("CrossBeamNative", "NSD discovery start failed for $serviceType: $errorCode")
        stopNsdDiscovery()
      }

      override fun onStopDiscoveryFailed(serviceType: String?, errorCode: Int) {
        Log.e("CrossBeamNative", "NSD discovery stop failed for $serviceType: $errorCode")
        stopNsdDiscovery()
      }

      override fun onDiscoveryStarted(serviceType: String?) {
        Log.i("CrossBeamNative", "NSD discovery started for $serviceType")
      }

      override fun onDiscoveryStopped(serviceType: String?) {
        Log.i("CrossBeamNative", "NSD discovery stopped for $serviceType")
      }

      override fun onServiceFound(serviceInfo: NsdServiceInfo) {
        Log.i("CrossBeamNative", "NSD service found: ${serviceInfo.serviceName} type=${serviceInfo.serviceType}")
        if (serviceInfo.serviceType?.trimEnd('.') != this@CrossBeamEngine.serviceType.trimEnd('.')) return
        if (serviceInfo.serviceName == localServiceName) return
        nsdManager.resolveService(serviceInfo, object : NsdManager.ResolveListener {
          override fun onResolveFailed(serviceInfo: NsdServiceInfo?, errorCode: Int) {
            Log.e("CrossBeamNative", "NSD resolve failed for ${serviceInfo?.serviceName}: $errorCode")
          }

          override fun onServiceResolved(resolved: NsdServiceInfo) {
            val host: InetAddress? = resolved.host
            val attributes =
              if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) resolved.attributes else emptyMap()
            val debugHost = attributes["debugLanHost"]?.toString(Charsets.UTF_8)
            val debugAddress = if (context.applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE != 0 &&
              attributes["platform"]?.toString(Charsets.UTF_8) == "android-tv" && resolved.port == transferPort) {
              debugHost?.let { candidate ->
                val parts = candidate.split('.').mapNotNull { it.toIntOrNull()?.takeIf { n -> n in 0..255 } }
                if (parts.size != 4 || parts.joinToString(".") != candidate ||
                  !(parts[0] == 10 || (parts[0] == 172 && parts[1] in 16..31) || (parts[0] == 192 && parts[1] == 168))) null
                else runCatching {
                  val address = InetAddress.getByName(candidate)
                  val connectivity = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
                  address.takeIf { findLanNetwork(connectivity, it) != null }
                }.getOrNull()
              }
            } else null
            val hostAddress = (debugAddress ?: host)?.hostAddress
            val advertisedPlatform = attributes["platform"]?.toString(Charsets.UTF_8)
            val advertisedName = attributes["deviceName"]?.toString(Charsets.UTF_8)
            val advertisedKey = attributes["deviceKey"]?.toString(Charsets.UTF_8)
              ?: deviceKeyFromServiceName(resolved.serviceName)
              ?: resolved.serviceName
            Log.i("CrossBeamNative", "NSD resolved ${resolved.serviceName} endpoint=$hostAddress:${resolved.port} debugOverride=${debugAddress != null}")
            if (advertisedKey == getOrCreateDeviceKey(context)) return
            val displayName = bestPeerName(
              advertisedName,
              resolved.serviceName.takeUnless { it.startsWith("CrossBeam-") }
            )
            val profilePhoto = profilePhotoFromAttributes(attributes)
            val peer = mapOf(
              "id" to canonicalPeerId(advertisedKey),
              "deviceKey" to advertisedKey,
              "name" to displayName,
              "profilePhoto" to profilePhoto,
              "platform" to (advertisedPlatform ?: inferPeerPlatform(displayName)),
              "connection" to "local-network",
              "host" to hostAddress,
              "port" to resolved.port,
              "availability" to if (hostAddress != null && resolved.port > 0) "ready" else "unavailable",
              "isTransferReady" to (hostAddress != null && resolved.port > 0),
              "statusMessage" to if (hostAddress != null && resolved.port > 0) "Ready on local network" else "Could not resolve network endpoint",
              "isTrusted" to false,
              "lastSeenAt" to System.currentTimeMillis()
            )
            if (isSelfPeer(peer)) return
            upsertPeer(peer)
            if (profilePhoto != null && hostAddress != null && resolved.port > 0) {
              requestFullProfilePhoto(canonicalPeerId(advertisedKey), hostAddress, resolved.port)
            }
          }
        })
      }

      override fun onServiceLost(serviceInfo: NsdServiceInfo) {
        val deviceKey = deviceKeyFromServiceName(serviceInfo.serviceName)
        val lostId = if (deviceKey != null) {
          canonicalPeerId(deviceKey)
        } else {
          peers.entries.firstOrNull { it.value["name"] == serviceInfo.serviceName }?.key
        }
        if (lostId != null) {
          val peer = peers[lostId]
          val routes = peer?.let { peerConnections(it) } ?: emptySet()
          val direct = wifiDirectEndpoints[lostId]
          if (direct != null) {
            val replacement = direct + ("availableConnections" to (routes - "local-network").toList())
            peers[lostId] = replacement
            sendEvent("onPeerFound", replacement)
            return
          }
          val fallbackConnection = when {
            hasNearbyDirectPeer(lostId) -> "wifi-direct"
            routes.contains("ble") -> "ble"
            else -> null
          }
          if (peer != null && fallbackConnection != null) {
            val downgraded = peer.toMutableMap().apply {
              remove("host")
              remove("port")
              put("connection", fallbackConnection)
              put("availableConnections", routes - "local-network")
              put("availability", "discovered")
              put("isTransferReady", false)
              put(
                "statusMessage",
                if (fallbackConnection == "wifi-direct")
                  "Available over Wi-Fi Direct"
                else
                  "Local network route was lost; nearby over Bluetooth"
              )
              put("lastSeenAt", System.currentTimeMillis())
            }
            peers[lostId] = downgraded
            sendEvent("onPeerFound", downgraded)
          } else if (peers.remove(lostId) != null) {
            sendEvent("onPeerLost", mapOf("id" to lostId))
          }
        }
      }
    }

    discoveryListener = listener
    nsdManager.discoverServices(serviceType, NsdManager.PROTOCOL_DNS_SD, listener)
  }

  internal fun stopNsdDiscovery() {
    val context = runtimeContext() ?: return
    val listener = discoveryListener ?: return
    val nsdManager = context.getSystemService(Context.NSD_SERVICE) as? NsdManager ?: return
    try {
      nsdManager.stopServiceDiscovery(listener)
    } catch (_: IllegalArgumentException) {
      // Android throws when discovery already stopped; the desired state is still stopped.
    } finally {
      discoveryListener = null
      val lostIds = peers.entries
        .filter { (_, peer) -> peer["connection"] == "local-network" || peer.containsKey("host") }
        .map { it.key }
      lostIds.forEach { id ->
        peers.remove(id)
        sendEvent("onPeerLost", mapOf("id" to id))
      }
      releaseMulticastLock()
    }
  }

  private fun connectTransferSocket(context: Context, socket: Socket, route: Map<String, Any?>) {
    val host = route["host"] as? String ?: throw IOException("Peer host is unavailable")
    val port = (route["port"] as? Number)?.toInt() ?: throw IOException("Peer port is unavailable")
    val address = InetAddress.getByName(host)
    if (route["connection"] == "local-network" || route["connection"] == "wifi-direct") {
      val connectivity = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
      val routeNetwork = findLanNetwork(connectivity, address)
      if (routeNetwork != null) {
        runCatching { routeNetwork.bindSocket(socket) }
          .onFailure { Log.w("CrossBeamNative", "Could not bind transfer socket to peer network", it) }
      } else if (route["connection"] == "wifi-direct") {
        Log.w("CrossBeamNative", "No matching Wi-Fi P2P network found for $host; using Android default routing")
      }
    }
    Log.i("CrossBeamNative", "Transfer connecting endpoint=$host:$port route=${route["connection"]} qr=${route["qrExpiresAt"] != null}")
    try {
      socket.connect(InetSocketAddress(address, port), socketConnectTimeoutMs)
    } catch (error: IOException) {
      Log.w("CrossBeamNative", "Transfer connection failed endpoint=$host:$port", error)
      throw error
    }
    Log.i("CrossBeamNative", "Transfer socket connected endpoint=$host:$port")
    socket.soTimeout = socketReadTimeoutMs
    socket.tcpNoDelay = true
  }

  internal fun sendFilesToPeer(
    transferId: String,
    peerId: String,
    preferredRoute: Map<String, Any?>?,
    files: List<Map<String, Any?>>,
    preferWifiDirect: Boolean
  ) {
    val context = runtimeContext() ?: throw IllegalStateException("App context is unavailable")
    check(outgoingSlot.tryAcquire()) { "A file transfer is already being sent" }
    val initialSocket = Socket()
    if (activeSockets.putIfAbsent(transferId, initialSocket) != null) {
      initialSocket.close()
      outgoingSlot.release()
      throw IllegalStateException("Transfer is already active")
    }
    beginForegroundTransfer(context)

    thread(name = "CrossBeamOutgoingTransfer", isDaemon = true) {
      var socket = initialSocket
      var totalBytes = 0L
      var transferred = 0L
      var lastNotification = 0L
      var lastProgressEvent = 0L
      val activityManager = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
      val sendBufferSize = if (activityManager?.isLowRamDevice == true) 256 * 1024 else transferChunkSize
      try {
        emitTransfer(transferId, peerId, null, 0, 0, "queued", null)
        val outgoingFiles = files.map { file ->
          if (cancelledTransfers.contains(transferId)) throw TransferCancelledException()
          val name = sanitizeFileName(file["name"] as? String ?: "received-file")
          val uri = Uri.parse(file["uri"] as? String ?: throw IllegalArgumentException("Missing file URI"))
          val mimeType = (file["mimeType"] as? String)
            ?.takeIf {
              it.length <= 255 &&
                Regex("^[A-Za-z0-9!#$&^_.+-]+/[A-Za-z0-9!#$&^_.+-]+$").matches(it)
            }
            ?: "application/octet-stream"
          val (checksum, actualSize) = calculateSha256AndSize(context, uri, transferId)
          validateOutgoingFile(name, mimeType, actualSize)
          OutgoingFileHeader(name, uri, mimeType, actualSize, checksum)
        }
        totalBytes = outgoingFiles.fold(0L) { total, file ->
          Math.addExact(total, file.size).also {
            if (it > maxBatchSize) throw IllegalArgumentException("Transfer batch is too large")
          }
        }

        val latestRoute = resolvePeer(peerId)
        val availableRoute = latestRoute ?: preferredRoute?.takeIf { hasTransferEndpoint(it) }
        val isPhoneToTv = !isAndroidTv(context) &&
          (availableRoute?.get("platform") == "android-tv" ||
            wifiDirectPeers[peerId]?.get("platform") == "android-tv")
        var route = when {
          preferWifiDirect || availableRoute == null -> connectWifiDirectPeer(peerId)
          isPhoneToTv -> runCatching { connectWifiDirectPeer(peerId) }
            .getOrElse { error ->
              if (hasTransferEndpoint(availableRoute)) {
                Log.w("CrossBeamNative", "Direct phone-to-TV route unavailable; falling back to the existing network route", error)
                availableRoute
              } else throw error
            }
          else -> availableRoute
        }
        Log.i("CrossBeamNative", "Transfer $transferId selected route=${route["connection"]} endpoint=${route["host"]}:${route["port"]}")
        if (cancelledTransfers.contains(transferId)) throw TransferCancelledException()
        try {
          val reverseSocket = route["preconnectedSocket"] as? Socket
          if (reverseSocket != null) {
            if (!activeSockets.replace(transferId, socket, reverseSocket)) {
              reverseSocket.close()
              throw IOException("Transfer socket was replaced before the reverse connection was ready")
            }
            runCatching { socket.close() }
            socket = reverseSocket
            socket.soTimeout = socketReadTimeoutMs
            socket.tcpNoDelay = true
          } else {
            connectTransferSocket(context, socket, route)
          }
        } catch (error: IOException) {
          if (cancelledTransfers.contains(transferId)) throw TransferCancelledException()
          if (route["connection"] != "local-network" || !hasNearbyDirectPeer(peerId)) throw error

          socket.close()
          val replacement = Socket()
          if (!activeSockets.replace(transferId, socket, replacement)) {
            replacement.close()
            throw error
          }
          socket = replacement
          if (cancelledTransfers.contains(transferId)) throw TransferCancelledException()
          Log.i("CrossBeamNative", "Transfer $transferId attempting Wi-Fi Direct fallback")
          val fallback = connectWifiDirectPeer(peerId)
          if (cancelledTransfers.contains(transferId)) throw TransferCancelledException()
          connectTransferSocket(context, socket, fallback)
          route = fallback
        }
        // Older receivers close the socket on an unknown protocol magic.
        // Reconnect for legacy manual approval only; no identity is asserted.
        val challenge = try {
          socket.soTimeout = headerTimeoutMs
          DataOutputStream(socket.getOutputStream()).apply { writeUTF(authenticatedProtocolMagic); flush() }
          ByteArray(32).also { DataInputStream(socket.getInputStream()).readFully(it) }
        } catch (error: java.io.EOFException) {
          if (cancelledTransfers.contains(transferId)) throw TransferCancelledException()
          socket.close()
          val replacement = Socket()
          if (!activeSockets.replace(transferId, socket, replacement)) {
            replacement.close()
            throw error
          }
          socket = replacement
          Thread.sleep(150)
          if (cancelledTransfers.contains(transferId)) throw TransferCancelledException()
          connectTransferSocket(context, socket, route)
          null
        }
        socket.soTimeout = socketReadTimeoutMs
        socket.use {
          DataOutputStream(BufferedOutputStream(socket.getOutputStream())).use { output ->
            DataInputStream(BufferedInputStream(socket.getInputStream())).use { socketInput ->
              if (challenge != null) {
              val identity = senderIdentity()
              val nonce = challenge
              val senderKey = getOrCreateDeviceKey(context)
              val senderName = getFriendlyDeviceName(context).take(60)
              val senderPlatform = localPlatform(context)
              val headers = outgoingFiles.map { IncomingFileHeader(it.name, it.mimeType, it.size, it.checksum) }
              val signature = java.security.Signature.getInstance("SHA256withECDSA").run {
                initSign(identity.private)
                update(identityTranscript(nonce, transferId, senderKey, senderName, senderPlatform, headers))
                sign()
              }
              val publicKey = identity.public.encoded
              output.writeUTF(senderKey)
              output.writeUTF(senderName)
              output.writeUTF(senderPlatform)
              output.writeInt(publicKey.size)
              output.write(publicKey)
              output.writeInt(signature.size)
              output.write(signature)
              } else {
                output.writeUTF(protocolMagic)
              }
              output.writeInt(chunkedProtocolVersion)
              output.writeUTF(transferId)
              output.writeInt(outgoingFiles.size)

              outgoingFiles.forEach { file ->
                output.writeUTF(file.name)
                output.writeUTF(file.mimeType)
                output.writeLong(file.size)
                output.writeUTF(file.checksum)
              }
              output.flush()

              emitTransfer(transferId, peerId, null, 0L, totalBytes, "queued", null, phase = "waiting-for-approval")
              val accepted = socketInput.readBoolean()
              val approvalMessage = socketInput.readUTF()
              if (!accepted) {
                throw TransferRejectedException(
                  approvalMessage.ifBlank { "Transfer rejected by receiver" }
                )
              }
              emitTransfer(transferId, peerId, null, 0L, totalBytes, "in-progress", null)

              outgoingFiles.forEachIndexed { index, file ->
                val name = file.name
                
                val requestedOffset = socketInput.readLong()
                 
                if (requestedOffset < 0L || requestedOffset > file.size) {
                    throw IllegalStateException("Receiver returned an invalid checkpoint for $name")
                }

                if (requestedOffset >= file.size) {
                    transferred += file.size
                } else {
                  context.contentResolver.openInputStream(file.uri)?.use { rawInput ->
                    if (requestedOffset > 0) {
                      var remainingToSkip = requestedOffset
                      while (remainingToSkip > 0) {
                          val skipped = rawInput.skip(remainingToSkip)
                          if (skipped <= 0L) {
                            if (rawInput.read() == -1) break
                            remainingToSkip -= 1
                            continue
                          }
                          remainingToSkip -= skipped
                      }
                      if (remainingToSkip != 0L) {
                        throw IllegalStateException("Unable to seek source file to resume checkpoint")
                      }
                      transferred += requestedOffset
                    }

                    BufferedInputStream(rawInput).use { input ->
                      val buffer = ByteArray(sendBufferSize)
                      var fileOffset = requestedOffset
                      var read = input.read(buffer)
                      while (read > 0) {
                      if (cancelledTransfers.contains(transferId)) {
                        throw TransferCancelledException()
                      }
                      
                      while (pausedTransfers.contains(transferId)) {
                        Thread.sleep(500)
                        if (cancelledTransfers.contains(transferId)) throw TransferCancelledException()
                      }

                      val chunkOffset = fileOffset
                      val chunkChecksum = sha256(buffer, read)

                      output.writeLong(chunkOffset)
                      output.writeInt(read)
                      output.writeUTF(chunkChecksum)
                      output.write(buffer, 0, read)
                      output.flush()

                      val ack = socketInput.readBoolean()
                      val nextOffset = socketInput.readLong()
                      if (!ack) {
                        throw IllegalStateException("Receiver rejected chunk at offset $chunkOffset for $name")
                      }
                      if (nextOffset != chunkOffset + read) {
                        throw IllegalStateException("Receiver returned an invalid checkpoint for $name")
                      }

                      transferred += read
                      fileOffset += read
                      
                      val now = android.os.SystemClock.elapsedRealtime()
                      if (now - lastNotification >= 500) {
                          lastNotification = now
                          val percent = (transferred * 100 / max(totalBytes, 1L)).toInt().coerceIn(0, 99)
                          CrossBeamTransferService.updateNotification(
                              context,
                              "Sending files",
                              "Progress: $percent%",
                              percent,
                              100
                          )
                      }

                      if (now - lastProgressEvent >= progressEventIntervalMs) {
                        lastProgressEvent = now
                        emitTransfer(
                          transferId,
                          peerId,
                          name,
                          transferred,
                          totalBytes,
                          "in-progress",
                          null,
                          file.mimeType,
                          fileIndex = index,
                          fileSize = file.size
                        )
                      }
                        read = input.read(buffer)
                      }
                      if (fileOffset != file.size) {
                        throw IllegalStateException("Source file size changed while sending $name")
                      }
                    }
                  } ?: throw IllegalArgumentException("Unable to open file: $name")
                }

                if (index == outgoingFiles.lastIndex) {
                  emitTransfer(transferId, peerId, null, transferred, totalBytes, "in-progress", null, phase = "verifying")
                }
                val fileCommitted = socketInput.readBoolean()
                val commitMessage = socketInput.readUTF()
                if (!fileCommitted) {
                  throw IllegalStateException(
                    commitMessage.ifBlank { "Receiver could not commit $name" }
                  )
                }
                emitTransfer(
                  transferId,
                  peerId,
                  name,
                  transferred,
                  totalBytes,
                  "in-progress",
                  null,
                  file.mimeType,
                  null,
                  file.checksum,
                  true,
                  index,
                  file.size
                )
                output.flush()
              }

              val batchCommitted = socketInput.readBoolean()
              val batchMessage = socketInput.readUTF()
              if (!batchCommitted) {
                throw IllegalStateException(
                  batchMessage.ifBlank { "Receiver did not commit the transfer" }
                )
              }
            }
          }
        }

        if (cancelledTransfers.remove(transferId)) {
          emitTransfer(transferId, peerId, null, transferred, max(totalBytes, 1L), "cancelled", null)
        } else {
          emitTransfer(transferId, peerId, null, totalBytes, totalBytes, "completed", null)
        }
      } catch (_: TransferCancelledException) {
        cancelledTransfers.remove(transferId)
        emitTransfer(transferId, peerId, null, transferred, max(totalBytes, 1L), "cancelled", null)
      } catch (error: TransferRejectedException) {
        Log.i("CrossBeamNative", "Transfer $transferId rejected: ${error.message}")
        emitTransfer(transferId, peerId, null, transferred, max(totalBytes, 1L), "rejected", error.message)
      } catch (error: Exception) {
        Log.w("CrossBeamNative", "Outgoing transfer $transferId failed", error)
        if (cancelledTransfers.remove(transferId)) {
          emitTransfer(transferId, peerId, null, transferred, max(totalBytes, 1L), "cancelled", null)
        } else {
          emitTransfer(transferId, peerId, null, transferred, max(totalBytes, 1L), "failed", error.message)
        }
      } finally {
          runCatching { socket.close() }
          if (routeOrNullIsPhoneOwned(peerId)) {
            // The reverse socket is one-shot. Tear down the P2P group so the
            // next transfer starts with a fresh TV callback connection.
            disconnectWifiDirectGroup()
          }
          activeSockets.remove(transferId, socket)
          cancelledTransfers.remove(transferId)
          pausedTransfers.remove(transferId)
          endForegroundTransfer(context)
          outgoingSlot.release()
      }
    }
  }

  private fun routeOrNullIsPhoneOwned(peerId: String): Boolean =
    wifiDirectEndpoints[peerId]?.get("wifiDirectReverse") == true ||
      wifiDirectReverseSocket?.isClosed == false

  private fun getStructuredOutputDir(downloadsRoot: File, mimeType: String): File {
    return File(downloadsRoot, "CrossBeam/${getMimeSubfolder(mimeType)}")
  }

  private fun getMimeSubfolder(mimeType: String): String = when {
      mimeType.startsWith("image/") -> "Images"
      mimeType.startsWith("video/") -> "Videos"
      mimeType.startsWith("audio/") -> "Audio"
      mimeType == "application/pdf" || mimeType.startsWith("text/") || 
        mimeType.contains("word") || mimeType.contains("excel") || mimeType.contains("powerpoint") -> "Documents"
      else -> "Others"
  }

  private fun checkStorageSpace(context: Context, totalSize: Long) {
    val statFs = android.os.StatFs(context.filesDir.absolutePath)
    val availableBytes = statFs.availableBlocksLong * statFs.blockSizeLong
    val requiredBytes = try {
      Math.addExact(Math.multiplyExact(totalSize, 2L), 100L * 1024L * 1024L)
    } catch (_: ArithmeticException) {
      Long.MAX_VALUE
    }
    
    if (availableBytes < requiredBytes) {
      throw IllegalStateException("Insufficient storage for a safe, atomic receive")
    }
  }

  private fun validateOutgoingFile(name: String, mimeType: String, size: Long) {
    if (name.length > 255) throw IllegalArgumentException("File name is too long")
    if (mimeType.length > 255) throw IllegalArgumentException("MIME type is too long")
    if (!Regex("^[A-Za-z0-9!#$&^_.+-]+/[A-Za-z0-9!#$&^_.+-]+$").matches(mimeType)) {
      throw IllegalArgumentException("Invalid MIME type")
    }
    if (size < 0L || size > maxFileSize) throw IllegalArgumentException("File size is not supported")
  }

  private fun validateIncomingHeader(header: IncomingFileHeader) {
    validateOutgoingFile(header.name, header.mimeType, header.size)
    if (!Regex("^[0-9a-f]{64}$").matches(header.checksum)) {
      throw IllegalArgumentException("Invalid file checksum")
    }
  }

  private fun partialFileFor(context: Context, header: IncomingFileHeader): File {
    val directory = File(context.filesDir, "crossbeam-partials")
    if (!directory.exists() && !directory.mkdirs()) {
      throw IllegalStateException("Could not create partial transfer directory")
    }
    val nameBytes = header.name.toByteArray(Charsets.UTF_8)
    val nameHash = sha256(nameBytes, nameBytes.size)
    val legacy = File(directory, "${header.checksum.take(24)}-${header.name.take(180)}.crossbeam-part")
    val partial = File(directory, "${header.checksum}-$nameHash.crossbeam-part")
    if (!partial.exists() && legacy.isFile) legacy.renameTo(partial)
    return partial
  }

  private fun uniqueMediaStoreName(context: Context, relativePath: String, fileName: String): String {
    val resolver = context.contentResolver
    val collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI
    val dot = fileName.lastIndexOf('.')
    val base = if (dot > 0) fileName.substring(0, dot) else fileName
    val extension = if (dot > 0) fileName.substring(dot) else ""
    var candidate = fileName
    var index = 1
    while (true) {
      resolver.query(
        collection,
        arrayOf(MediaStore.MediaColumns._ID),
        "${MediaStore.MediaColumns.DISPLAY_NAME}=? AND ${MediaStore.MediaColumns.RELATIVE_PATH}=?",
        arrayOf(candidate, relativePath),
        null
      )?.use { cursor ->
        if (!cursor.moveToFirst()) return candidate
      } ?: return candidate
      candidate = "$base ($index)$extension"
      index += 1
    }
  }

  private fun publishReceivedFile(
    context: Context,
    partial: File,
    header: IncomingFileHeader
  ): String {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      val relativePath = "${Environment.DIRECTORY_DOWNLOADS}/CrossBeam/${getMimeSubfolder(header.mimeType)}/"
      val displayName = uniqueMediaStoreName(context, relativePath, header.name)
      val values = ContentValues().apply {
        put(MediaStore.MediaColumns.DISPLAY_NAME, displayName)
        put(MediaStore.MediaColumns.MIME_TYPE, header.mimeType)
        put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath)
        put(MediaStore.MediaColumns.IS_PENDING, 1)
      }
      val resolver = context.contentResolver
      val destination = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
        ?: throw IllegalStateException("Could not create the destination file")
      try {
        resolver.openOutputStream(destination, "w")?.use { output ->
          partial.inputStream().use { input -> input.copyTo(output, DEFAULT_BUFFER_SIZE) }
        } ?: throw IllegalStateException("Could not open the destination file")
        values.clear()
        values.put(MediaStore.MediaColumns.IS_PENDING, 0)
        if (resolver.update(destination, values, null, null) <= 0) {
          throw IllegalStateException("Could not publish the received file")
        }
        partial.delete()
        return destination.toString()
      } catch (error: Exception) {
        resolver.delete(destination, null, null)
        throw error
      }
    }

    val canWritePublicDownloads = hasPermission(context, Manifest.permission.WRITE_EXTERNAL_STORAGE) &&
      Environment.getExternalStorageState() == Environment.MEDIA_MOUNTED
    val outputDir = if (canWritePublicDownloads) {
      getStructuredOutputDir(
        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), header.mimeType
      )
    } else {
      File(context.filesDir, "CrossBeam/${getMimeSubfolder(header.mimeType)}")
    }
    if (!outputDir.isDirectory && !outputDir.mkdirs()) {
      throw IllegalStateException("Could not create storage directory")
    }
    val destination = uniqueDestination(outputDir, header.name)
    val staging = File.createTempFile(".crossbeam-", ".tmp", outputDir)
    try {
      FileOutputStream(staging).use { output ->
        partial.inputStream().use { input -> input.copyTo(output, DEFAULT_BUFFER_SIZE) }
        output.fd.sync()
      }
      if (!staging.renameTo(destination)) throw IllegalStateException("Could not publish the received file")
    } finally {
      staging.delete()
    }
    partial.delete()
    if (canWritePublicDownloads) {
      MediaScannerConnection.scanFile(context, arrayOf(destination.absolutePath), arrayOf(header.mimeType), null)
    }
    return destination.absolutePath
  }

  private fun receiveFilesFromPeer(socket: Socket) {
    val context = runtimeContext() ?: run {
      socket.close()
      return
    }
    val peerId = socket.inetAddress.hostAddress ?: "unknown-peer"
    var currentTransferId: String? = null
    var batchTotal = 0L
    var batchTransferred = 0L
    var foregroundStarted = false

    socket.use transfer@ { client ->
      try {
        client.soTimeout = headerTimeoutMs
        client.tcpNoDelay = true
        DataInputStream(BufferedInputStream(client.getInputStream())).use { input ->
          DataOutputStream(BufferedOutputStream(client.getOutputStream())).use { output ->
            val magic = input.readUTF()
            if (magic == pairingProbeMagic) {
              val key = input.readUTF()
              val token = input.readUTF()
              val remaining = if (key == getOrCreateDeviceKey(context) && pairingTokenPattern.matches(token)) {
                pairingMillisecondsRemaining(token)
              } else 0
              output.writeInt(remaining)
              output.flush()
              return@transfer
            }
            if (magic == profilePhotoProtocolMagic) {
              val photo = readFullProfilePhoto(context)
              output.writeInt(photo?.size ?: 0)
              if (photo != null) output.write(photo)
              output.flush()
              return@transfer
            }
            val authenticated = magic == authenticatedProtocolMagic
            if (!authenticated && magic != protocolMagic) throw IllegalArgumentException("Unsupported CrossBeam protocol")
            var verifiedKey: String? = null
            var verifiedName: String? = null
            var verifiedPlatform: String? = null
            var fingerprint: String? = null
            var nonce: ByteArray? = null
            var publicKeyBytes: ByteArray? = null
            var proof: ByteArray? = null
            if (authenticated) {
              nonce = ByteArray(32).also { java.security.SecureRandom().nextBytes(it) }
              output.write(nonce)
              output.flush()
              verifiedKey = input.readUTF().also { require(transferIdPattern.matches(it)) }
              verifiedName = input.readUTF().also { require(it.length in 1..60) }
              verifiedPlatform = input.readUTF().also { require(it == "android" || it == "android-tv") }
              publicKeyBytes = readBoundedBytes(input, 512)
              proof = readBoundedBytes(input, 256)
            }
            if (input.readInt() != chunkedProtocolVersion) throw IllegalArgumentException("Unsupported protocol version")

            val transferId = input.readUTF()
            require(transferIdPattern.matches(transferId)) { "Invalid transfer ID" }
            val fileCount = input.readInt()
            if (fileCount !in 1..maxFileCount) {
              throw IllegalArgumentException("Invalid file count")
            }
            
            val pendingFiles = mutableListOf<IncomingFileHeader>()
            batchTotal = 0L
            repeat(fileCount) {
              val header = IncomingFileHeader(sanitizeFileName(input.readUTF()), input.readUTF(), input.readLong(), input.readUTF())
              validateIncomingHeader(header)
              batchTotal = Math.addExact(batchTotal, header.size)
              if (batchTotal > maxBatchSize) throw IllegalArgumentException("Transfer batch is too large")
              pendingFiles.add(header)
            }

            if (authenticated) {
              val encoded = requireNotNull(publicKeyBytes)
              val key = java.security.KeyFactory.getInstance("EC").generatePublic(java.security.spec.X509EncodedKeySpec(encoded))
              val valid = java.security.Signature.getInstance("SHA256withECDSA").run {
                initVerify(key)
                update(identityTranscript(requireNotNull(nonce), transferId, requireNotNull(verifiedKey), requireNotNull(verifiedName), requireNotNull(verifiedPlatform), pendingFiles))
                verify(requireNotNull(proof))
              }
              require(valid) { "Sender identity verification failed" }
              fingerprint = sha256(encoded, encoded.size)
            }
            if (activeSockets.putIfAbsent(transferId, client) != null) {
              output.writeBoolean(false)
              output.writeUTF("Transfer is already active")
              output.flush()
              return@transfer
            }
            currentTransferId = transferId
            try {
              checkStorageSpace(context, batchTotal)
            } catch (error: IllegalStateException) {
              output.writeBoolean(false)
              output.writeUTF(error.message ?: "Receiver has insufficient storage")
              output.flush()
              throw error
            }

            val decision = CompletableFuture<Boolean>()
            pendingIncomingApprovals[transferId] = decision
            val deadline = android.os.SystemClock.elapsedRealtime() + 120_000L
            val accepted = try {
              Log.i("CrossBeamNative", "Incoming transfer awaiting approval: $transferId")
              val ready = isAndroidTv(context) && AlwaysReadyService.running && AlwaysReadyService.enabled(context)
              if (ready) {
                alwaysReadyIncoming.add(transferId)
                incomingSenderNames[transferId] = verifiedName ?: resolvePeerDisplayName(peerId)
                NativeReceiptHistory.begin(context, transferId, peerId, incomingSenderNames[transferId] ?: peerId, pendingFiles.map { it.name }, batchTotal)
              }
              if (ready && isNativeTrusted(context, verifiedKey, fingerprint)) {
                decision.complete(true)
              } else {
                emitIncomingTransferRequest(
                  transferId, peerId, pendingFiles.map { it.name }, batchTotal,
                  verifiedKey, fingerprint, verifiedName, verifiedPlatform
                )
                if (ready && !tvForeground) {
                  runCatching { postIncomingNotification(transferId, "Incoming CrossBeam transfer", "${verifiedName ?: resolvePeerDisplayName(peerId)} · ${pendingFiles.size} file(s)") }
                    .onFailure { Log.w("CrossBeamNative", "Could not post incoming approval", it) }
                  TvApprovalOverlay.refresh(context)
                }
              }
              client.soTimeout = 250
              while (!decision.isDone && android.os.SystemClock.elapsedRealtime() < deadline) {
                try {
                  if (input.read() < 0) throw TransferCancelledException()
                  throw IllegalStateException("Received file data before approval")
                } catch (_: SocketTimeoutException) {
                  // Poll for a local decision while also detecting sender disconnects.
                }
              }
              decision.getNow(false)
            } finally {
              pendingRequestDetails.remove(transferId)
              pendingIncomingApprovals.remove(transferId, decision)
              TvApprovalOverlay.refresh(context)
              NotificationManagerCompat.from(context).cancel(transferId, 2)
            }
            if (cancelledTransfers.contains(transferId)) throw TransferCancelledException()
            client.soTimeout = socketReadTimeoutMs
            val rejection = if (decision.isDone) "Transfer rejected by receiver" else "Approval timed out"
            output.writeBoolean(accepted)
            output.writeUTF(if (accepted) "" else rejection)
            output.flush()
            if (!accepted) {
              emitTransfer(
                transferId,
                peerId,
                pendingFiles.firstOrNull()?.name,
                0,
                batchTotal,
                "rejected",
                rejection
              )
              return@transfer
            }

            if (!alwaysReadyIncoming.contains(transferId)) {
              beginForegroundTransfer(context)
              foregroundStarted = true
            }
            emitTransfer(
              transferId, peerId, null, 0, batchTotal, "in-progress", null,
              batchFileNames = pendingFiles.map { it.name }
            )
            var lastNotification = 0L
            var lastProgressEvent = 0L
            var chunk = ByteArray(0)
            pendingFiles.forEachIndexed { index, header ->
              if (cancelledTransfers.contains(transferId)) throw TransferCancelledException()
              val partial = partialFileFor(context, header)
              val offset = if (partial.exists() && partial.isFile && partial.length() <= header.size) partial.length() else 0L
              if (offset == 0L && partial.exists()) partial.delete()

              output.writeLong(offset)
              output.flush()
              batchTransferred += offset

              if (offset < header.size) {
                RandomAccessFile(partial, "rw").use { fileOutput ->
                  fileOutput.seek(offset)
                  var remaining = header.size - offset
                  while (remaining > 0) {
                    if (cancelledTransfers.contains(transferId)) throw TransferCancelledException()
                    while (pausedTransfers.contains(transferId)) {
                      Thread.sleep(250)
                      if (cancelledTransfers.contains(transferId)) throw TransferCancelledException()
                    }

                    val chunkOffset = input.readLong()
                    val chunkLength = input.readInt()
                    val chunkChecksum = input.readUTF()
                    
                    if (chunkOffset != fileOutput.filePointer) throw IllegalStateException("Unexpected chunk offset")
                    if (
                      chunkLength <= 0 ||
                      chunkLength > transferChunkSize ||
                      chunkLength.toLong() > remaining
                    ) {
                      throw IllegalArgumentException("Invalid chunk length")
                    }
                    if (!Regex("^[0-9a-f]{64}$").matches(chunkChecksum)) {
                      throw IllegalArgumentException("Invalid chunk checksum")
                    }
                    
                    if (chunk.size < chunkLength) chunk = ByteArray(chunkLength)
                    input.readFully(chunk, 0, chunkLength)
                    if (sha256(chunk, chunkLength) != chunkChecksum) throw IllegalStateException("Chunk checksum mismatch")

                    fileOutput.write(chunk, 0, chunkLength)
                    fileOutput.fd.sync()
                    remaining -= chunkLength
                    batchTransferred += chunkLength
                    output.writeBoolean(true)
                    output.writeLong(fileOutput.filePointer)
                    output.flush()
                    
                    val now = android.os.SystemClock.elapsedRealtime()
                    if (now - lastNotification >= 500) {
                      lastNotification = now
                      val percent = (batchTransferred * 100 / max(batchTotal, 1L)).toInt().coerceIn(0, 99)
                      if (alwaysReadyIncoming.contains(transferId)) AlwaysReadyService.notifyProgress(context, batchTransferred, batchTotal, "in-progress")
                      else CrossBeamTransferService.updateNotification(context, "Receiving files", "Progress: $percent%", percent, 100)
                    }
                    if (now - lastProgressEvent >= progressEventIntervalMs) {
                      lastProgressEvent = now
                      emitTransfer(
                        transferId, peerId, header.name, batchTransferred, batchTotal,
                        "in-progress", null, header.mimeType, fileIndex = index, fileSize = header.size
                      )
                    }
                  }
                }
              }

              if (index == pendingFiles.lastIndex) {
                emitTransfer(transferId, peerId, null, batchTransferred, batchTotal, "in-progress", null, phase = "verifying")
              }
              if (!partial.exists()) partial.createNewFile()
              if (partial.length() != header.size) {
                throw IllegalStateException("Received file size mismatch")
              }
              if (header.checksum != calculateSha256(partial)) {
                partial.delete()
                throw IllegalStateException("Checksum mismatch")
              }
              if (cancelledTransfers.contains(transferId)) throw TransferCancelledException()
              val savedUri = try {
                publishReceivedFile(context, partial, header)
              } catch (error: Exception) {
                output.writeBoolean(false)
                output.writeUTF((error.message ?: "Could not save received file").take(512))
                output.flush()
                throw error
              }
              emitTransfer(
                transferId,
                peerId,
                header.name,
                batchTransferred,
                batchTotal,
                "in-progress",
                null,
                header.mimeType,
                savedUri,
                header.checksum,
                true,
                index,
                header.size
              )
              output.writeBoolean(true)
              output.writeUTF("")
              output.flush()
            }
            emitTransfer(transferId, peerId, null, batchTotal, batchTotal, "completed", null)
            output.writeBoolean(true)
            output.writeUTF("")
            output.flush()
          }
        }
      } catch (_: TransferCancelledException) {
        val transferId = currentTransferId ?: return@transfer
        cancelledTransfers.remove(transferId)
        emitTransfer(transferId, peerId, null, batchTransferred, max(batchTotal, 1L), "cancelled", null)
      } catch (error: Exception) {
        Log.w("CrossBeamNative", "Incoming transfer failed before or during approval", error)
        val transferId = currentTransferId ?: return@transfer
        if (cancelledTransfers.remove(transferId)) {
          emitTransfer(transferId, peerId, null, batchTransferred, max(batchTotal, 1L), "cancelled", null)
        } else {
          emitTransfer(transferId, peerId, null, batchTransferred, max(batchTotal, 1L), "failed", error.message)
        }
      } finally {
        currentTransferId?.let {
          activeSockets.remove(it, client)
          cancelledTransfers.remove(it)
          pausedTransfers.remove(it)
          pendingRequestDetails.remove(it)
          pendingIncomingApprovals.remove(it)?.complete(false)
          alwaysReadyIncoming.remove(it)
          incomingSenderNames.remove(it)
        }
        if (foregroundStarted) endForegroundTransfer(context)
      }
    }
  }

  internal fun startBleDiscovery() {
    val context = runtimeContext() ?: return
    if (!hasBluetoothScanPermission(context) || !hasBluetoothConnectPermission(context)) return
    val bluetoothManager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
    bluetoothAdapter = bluetoothManager?.adapter

    if (bluetoothAdapter == null || bluetoothAdapter?.isEnabled == false) return

    val deviceKey = getOrCreateDeviceKey(context)
    bleAdvertiser = if (hasBluetoothAdvertisePermission(context)) {
      bluetoothAdapter?.bluetoothLeAdvertiser
    } else {
      null
    }
    bleScanner = bluetoothAdapter?.bluetoothLeScanner

    // --- Start Advertising ---
    val settings = AdvertiseSettings.Builder()
      .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_BALANCED)
      .setConnectable(true)
      .setTimeout(0)
      .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_MEDIUM)
      .build()

    val identity = deviceKey.toByteArray(Charsets.UTF_8)
    val advertiser = bleAdvertiser
    if (advertiser != null && bleAdvertiseCallback == null && identity.size <= 13) {
      val uuid = ParcelUuid(bleServiceUuid)
      // Keep the UUID and identity in separate legacy packets. Each has a 31-byte limit.
      val data = AdvertiseData.Builder().addServiceUuid(uuid).build()
      val scanResponse = AdvertiseData.Builder().addServiceData(uuid, identity).build()
      val callback = object : AdvertiseCallback() {
        override fun onStartSuccess(settingsInEffect: AdvertiseSettings?) = Unit
        override fun onStartFailure(errorCode: Int) {
          if (bleAdvertiseCallback === this) bleAdvertiseCallback = null
          Log.w("CrossBeamNative", "Bluetooth discovery advertisement failed: $errorCode")
        }
      }
      bleAdvertiseCallback = callback
      advertiser.startAdvertising(settings, data, scanResponse, callback)
    }

    // --- Start Scanning ---
    val scanner = bleScanner ?: return
    if (bleScanCallback != null) return
    val filter = ScanFilter.Builder()
      .setServiceUuid(ParcelUuid(bleServiceUuid))
      .build()

    bleScanCallback = object : ScanCallback() {
      override fun onScanResult(callbackType: Int, result: ScanResult) {
        val deviceKey = parseBleDeviceKey(result)
          ?.takeIf { transferIdPattern.matches(it) && it != getOrCreateDeviceKey(context) }
          ?: return
        val name = parseBleDeviceName(result) ?: "Nearby Device"

        val peer = mapOf(
          "id" to canonicalPeerId(deviceKey),
          "deviceKey" to deviceKey,
          "name" to name,
          "platform" to inferPeerPlatform(name),
          "connection" to "ble",
          "availability" to "discovered",
          "isTransferReady" to false,
          "statusMessage" to "Discovered over Bluetooth; waiting for a network endpoint",
          "isTrusted" to false,
          "lastSeenAt" to System.currentTimeMillis()
        )
        upsertPeer(peer)
      }

      override fun onScanFailed(errorCode: Int) {
        bleScanCallback = null
      }
    }

    scanner.startScan(listOf(filter), android.bluetooth.le.ScanSettings.Builder().build(), bleScanCallback)
  }

  internal fun stopBleDiscovery() {
    val context = runtimeContext()
    try {
      if (context == null || hasBluetoothAdvertisePermission(context)) {
        bleAdvertiser?.stopAdvertising(bleAdvertiseCallback)
      }
      if (context == null || hasBluetoothScanPermission(context)) {
        bleScanner?.stopScan(bleScanCallback)
      }
    } catch (_: Exception) {}
    bleAdvertiseCallback = null
    bleScanCallback = null
    peers.entries.removeIf { (_, peer) ->
      peer["connection"] == "ble" && !hasTransferEndpoint(peer)
    }
  }

  private fun calculateSha256AndSize(context: Context, uri: Uri, transferId: String): Pair<String, Long> {
    val digest = MessageDigest.getInstance("SHA-256")
    var totalBytes = 0L
    context.contentResolver.openInputStream(uri)?.use { rawInput ->
      BufferedInputStream(rawInput).use { input ->
        val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
        var read = input.read(buffer)
        while (read > 0) {
          if (cancelledTransfers.contains(transferId)) throw TransferCancelledException()
          digest.update(buffer, 0, read)
          totalBytes = Math.addExact(totalBytes, read.toLong())
          if (totalBytes > maxFileSize) throw IllegalArgumentException("File size is not supported")
          read = input.read(buffer)
        }
      }
    } ?: throw IllegalArgumentException("Unable to read file for checksum")
    return digest.digest().joinToString("") { "%02x".format(it) } to totalBytes
  }

  private fun calculateSha256(file: File): String {
    val digest = MessageDigest.getInstance("SHA-256")
    BufferedInputStream(file.inputStream()).use { input ->
      val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
      var read = input.read(buffer)
      while (read >= 0) {
        digest.update(buffer, 0, read)
        read = input.read(buffer)
      }
    }
    return digest.digest().joinToString("") { "%02x".format(it) }
  }

  private fun sha256(bytes: ByteArray, length: Int): String {
    val digest = MessageDigest.getInstance("SHA-256")
    digest.update(bytes, 0, length)
    return digest.digest().joinToString("") { "%02x".format(it) }
  }

  internal fun emitTransfer(
    transferId: String,
    peerId: String,
    fileName: String?,
    bytesTransferred: Long,
    totalBytes: Long,
    status: String,
    errorMessage: String?,
    mimeType: String? = null,
    savedFilePath: String? = null,
    checksum: String? = null,
    integrityVerified: Boolean? = null,
    fileIndex: Int? = null,
    fileSize: Long? = null,
    phase: String? = null,
    batchFileNames: List<String>? = null
  ) {
    if (alwaysReadyIncoming.contains(transferId) && status in listOf("completed", "failed", "cancelled", "rejected")) {
      runtimeContext()?.let { runCatching { AlwaysReadyService.notifyProgress(it, bytesTransferred, totalBytes, status) } }
      alwaysReadyIncoming.remove(transferId)
    }
    val payload = mapOf(
        "transferId" to transferId,
        "peerId" to peerId,
        "peerName" to incomingSenderNames[transferId],
        "fileName" to fileName,
        "fileIndex" to fileIndex,
        "fileSize" to fileSize,
        "mimeType" to mimeType,
        "bytesTransferred" to bytesTransferred,
        "totalBytes" to totalBytes,
        "status" to status,
        "phase" to phase,
        "batchFileNames" to batchFileNames,
        "errorMessage" to errorMessage,
        "savedFilePath" to savedFilePath,
        "checksum" to checksum,
        "integrityVerified" to integrityVerified
      )
    val nativePersisted = NativeReceiptHistory.update(payload)
    sendEvent("onTransferProgress", payload + ("nativePersisted" to nativePersisted))
  }

  private fun sanitizeFileName(name: String): String {
    val cleaned = name
      .replace(Regex("[\\\\/:*?\"<>|\\p{Cntrl}]"), "_")
      .trim()
      .trim('.')
    if (cleaned.toByteArray(Charsets.UTF_8).size <= 220) return cleaned.ifBlank { "received-file" }
    val dot = cleaned.lastIndexOf('.')
    val extension = if (dot > 0) cleaned.substring(dot).takeIf {
      it.toByteArray(Charsets.UTF_8).size <= 20
    }.orEmpty() else ""
    val untrimmed = cleaned.removeSuffix(extension)
    var base = untrimmed.substring(0, untrimmed.offsetByCodePoints(0, minOf(220, untrimmed.codePointCount(0, untrimmed.length))))
    val maxBaseBytes = 220 - extension.toByteArray(Charsets.UTF_8).size
    while (base.toByteArray(Charsets.UTF_8).size > maxBaseBytes) {
      base = base.substring(0, base.offsetByCodePoints(base.length, -1))
    }
    return base + extension
  }

  private fun uniqueDestination(directory: File, fileName: String): File {
    val safeName = sanitizeFileName(fileName)
    var destination = File(directory, safeName)
    if (!destination.exists()) return destination

    val dot = safeName.lastIndexOf('.')
    val base = if (dot > 0) safeName.substring(0, dot) else safeName
    val ext = if (dot > 0) safeName.substring(dot) else ""
    var index = 1
    while (destination.exists()) {
      destination = File(directory, "$base ($index)$ext")
      index += 1
    }
    return destination
  }

  private data class IncomingFileHeader(
    val name: String,
    val mimeType: String,
    val size: Long,
    val checksum: String
  )

  private data class OutgoingFileHeader(
    val name: String,
    val uri: Uri,
    val mimeType: String,
    val size: Long,
    val checksum: String
  )

  private class TransferCancelledException : Exception()
  private class TransferRejectedException(message: String) : Exception(message)
}
