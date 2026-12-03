package com.crossbeam.nativebridge

import android.content.Context
import android.content.ContentValues
import android.database.sqlite.SQLiteDatabase
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject

/** Native receiver writes only its own incoming jobs; JS consumes the same SQLite rows. */
internal object NativeReceiptHistory {
    private data class Receipt(val path: String, val id: String, val peer: String, val name: String,
        val names: List<String>, val total: Long, val started: Long,
        val files: MutableMap<Int, JSONObject> = linkedMapOf(), var lastWrite: Long = 0)
    private val receipts = mutableMapOf<String, Receipt>()

    @Synchronized fun begin(context: Context, id: String, peer: String, name: String, names: List<String>, total: Long): Boolean {
        val path = AlwaysReadyService.prefs(context).getString("databasePath", null) ?: return false
        val receipt = Receipt(path, id, peer, name, names, total, System.currentTimeMillis())
        if (!write(receipt, "queued", 0, null)) return false
        receipts[id] = receipt
        return true
    }

    @Synchronized fun activeIds(): List<String> = receipts.keys.toList()

    @Synchronized fun update(event: Map<String, Any?>): Boolean {
        val id = event["transferId"] as? String ?: return false
        val receipt = receipts[id] ?: return false
        val status = event["status"] as? String ?: return false
        val terminal = status in listOf("completed", "failed", "cancelled", "rejected")
        val saved = event["savedFilePath"] as? String
        if (saved != null) {
            val index = (event["fileIndex"] as? Number)?.toInt() ?: receipt.files.size
            receipt.files[index] = JSONObject().apply {
                put("name", event["fileName"] ?: receipt.names.getOrNull(index) ?: "Received file")
                put("mimeType", event["mimeType"] ?: JSONObject.NULL)
                put("sizeBytes", event["fileSize"] ?: 0)
                put("savedUri", saved)
                put("checksum", event["checksum"] ?: JSONObject.NULL)
                put("integrityVerified", event["integrityVerified"] == true)
                put("status", "completed")
            }
        }
        val now = android.os.SystemClock.elapsedRealtime()
        if (!terminal && saved == null && now - receipt.lastWrite < 1000) return true
        val ok = write(receipt, status, (event["bytesTransferred"] as? Number)?.toLong() ?: 0, event["errorMessage"] as? String)
        if (ok) receipt.lastWrite = now
        if (terminal) receipts.remove(id)
        return ok
    }

    private fun write(r: Receipt, status: String, bytes: Long, error: String?): Boolean = runCatching {
        val results = JSONArray()
        val paths = JSONArray()
        r.names.forEachIndexed { index, name ->
            val file = r.files[index] ?: JSONObject().apply {
                put("name", name)
                put("status", if (status in listOf("failed", "cancelled", "rejected")) "failed" else "pending")
                put("integrityVerified", false)
            }
            results.put(file)
            if (file.has("savedUri")) paths.put(file.getString("savedUri"))
        }
        val values = ContentValues().apply {
            put("id", r.id); put("fileName", r.names.firstOrNull()); put("fileNames", JSONArray(r.names).toString())
            put("sizeBytes", r.total); put("bytesTransferred", bytes)
            put("progress", if (status == "completed") 100 else if (r.total > 0) (bytes.toDouble() * 100 / r.total).toInt().coerceIn(0,99) else 0)
            put("status", status); put("fromDeviceName", r.name); put("toDeviceName", "This Device")
            put("startedAt", r.started); put("updatedAt", System.currentTimeMillis()); put("errorMessage", error)
            put("savedFilePaths", paths.toString()); put("fileResults", results.toString())
            put("integrityVerified", if (status == "completed" && r.files.size == r.names.size && r.files.values.all { it.optBoolean("integrityVerified") }) 1 else 0)
            put("peerId", r.peer); put("retryable", 0)
        }
        // Keep the native writer in the same journal mode as Expo SQLite.
        SQLiteDatabase.openDatabase(r.path, null, SQLiteDatabase.OPEN_READWRITE or SQLiteDatabase.ENABLE_WRITE_AHEAD_LOGGING).use { db ->
            db.rawQuery("PRAGMA busy_timeout = 5000", null).use { it.moveToFirst() }
            check(db.insertWithOnConflict("transfers", null, values, SQLiteDatabase.CONFLICT_REPLACE) != -1L)
        }
        true
    }.onFailure { Log.w("CrossBeamNative", "Could not persist incoming transfer history", it) }.getOrDefault(false)
}
