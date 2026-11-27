package com.crossbeam.nativebridge

import android.content.ContentResolver
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import java.util.WeakHashMap

internal class AndroidShareInbox {
  private val seen = WeakHashMap<Intent, Boolean>()
  private val pending = ArrayDeque<Share>()

  @Synchronized
  fun enqueue(intent: Intent): Boolean {
    if (intent.action != Intent.ACTION_SEND && intent.action != Intent.ACTION_SEND_MULTIPLE) return false
    if (seen.put(intent, true) != null) return false

    val share = runCatching { readShare(intent) }.getOrElse {
      Share(error = "CrossBeam couldn't read the shared content. Try sharing it again.")
    }
    if (pending.size == 8) pending.removeFirst()
    pending.addLast(share)
    return true
  }

  fun consume(resolver: ContentResolver): List<Map<String, Any?>> {
    val batch = synchronized(this) { pending.toList().also { pending.clear() } }
    return batch.map { share ->
      val files = share.uris.mapIndexed { index, uri -> describeFile(resolver, uri, index, share.mimeType) }
      mapOf("files" to files, "text" to share.text, "error" to share.error)
    }
  }

  private fun readShare(intent: Intent): Share {
    val uris = linkedSetOf<Uri>()
    if (intent.action == Intent.ACTION_SEND_MULTIPLE) {
      val streams = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java)
      } else {
        @Suppress("DEPRECATION")
        intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM)
      }
      streams?.take(MAX_FILES + 1)?.let(uris::addAll)
    } else {
      val stream = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
      } else {
        @Suppress("DEPRECATION")
        intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
      }
      stream?.let(uris::add)
    }

    val clip = intent.clipData
    var clipText: CharSequence? = null
    if (clip != null) {
      for (index in 0 until minOf(clip.itemCount, MAX_FILES + 1)) {
        val item = clip.getItemAt(index)
        item.uri?.let(uris::add)
        if (clipText == null) clipText = item.text
      }
    }
    val rawText = intent.getCharSequenceExtra(Intent.EXTRA_TEXT) ?: clipText
    val text = rawText?.takeIf { it.length <= MAX_TEXT_LENGTH }?.toString()?.trim()?.takeIf(String::isNotEmpty)
    if (uris.size > MAX_FILES) return Share(error = "Share up to $MAX_FILES files at a time.")
    val contentUris = uris.filter { it.scheme == ContentResolver.SCHEME_CONTENT }
    val error = when {
      rawText != null && rawText.length > MAX_TEXT_LENGTH -> "The shared text is too long. Save it as a file and share the file."
      contentUris.size != uris.size -> "Some items couldn't be imported. Share files from the Files app."
      contentUris.isEmpty() && text == null -> "This share didn't include a readable file or text."
      else -> null
    }
    return Share(contentUris, text, intent.type, error)
  }

  private fun describeFile(resolver: ContentResolver, uri: Uri, index: Int, fallbackMime: String?): Map<String, Any?> {
    var name = "Shared file ${index + 1}"
    var size = 0L
    runCatching {
      resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { cursor ->
        if (cursor.moveToFirst()) {
          val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
          val sizeIndex = cursor.getColumnIndex(OpenableColumns.SIZE)
          if (nameIndex >= 0) cursor.getString(nameIndex)?.takeIf(String::isNotBlank)?.let { name = it.take(255) }
          if (sizeIndex >= 0 && !cursor.isNull(sizeIndex)) size = cursor.getLong(sizeIndex).coerceAtLeast(0)
        }
      }
    }
    val mime = runCatching { resolver.getType(uri) }.getOrNull() ?: fallbackMime
    return mapOf("uri" to uri.toString(), "name" to name, "sizeBytes" to size, "mimeType" to mime)
  }

  private data class Share(
    val uris: List<Uri> = emptyList(),
    val text: String? = null,
    val mimeType: String? = null,
    val error: String? = null
  )

  private companion object {
    const val MAX_FILES = 100
    const val MAX_TEXT_LENGTH = 256 * 1024
  }
}
