package com.crossbeam.nativebridge

import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.StateListDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.text.TextUtils
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.util.Log

/** Explicitly enabled TV-only overlay. All window operations run on the main thread. */
internal object TvApprovalOverlay {
    private val main = Handler(Looper.getMainLooper())
    private var window: WindowManager? = null
    private var panel: View? = null
    private var shownId: String? = null
    private var tick: Runnable? = null

    fun allowed(context: Context): Boolean =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            CrossBeamEngine.isAndroidTv(context) && Settings.canDrawOverlays(context)

    fun enabled(context: Context): Boolean =
        allowed(context) && AlwaysReadyService.running && AlwaysReadyService.enabled(context) &&
            AlwaysReadyService.prefs(context).getBoolean("approvalOverlay", false)

    fun refresh(context: Context) {
        val app = context.applicationContext
        main.post {
            if (!enabled(app) || CrossBeamEngine.tvForeground) {
                remove()
                return@post
            }
            val request = CrossBeamEngine.liveIncomingRequests().minByOrNull {
                (it["requestedAt"] as? Number)?.toLong() ?: 0L
            }
            val id = request?.get("transferId") as? String
            if (id == null) { remove(); return@post }
            if (shownId == id) return@post
            remove()
            runCatching { show(app, id, request) }.onFailure {
                remove()
                Log.w("CrossBeamNative", "TV approval overlay unavailable; notification fallback retained", it)
            }
        }
    }

    fun dismiss() { main.post { remove() } }

    private fun remove() {
        tick?.let { main.removeCallbacks(it) }
        tick = null
        panel?.let { view -> runCatching { window?.removeViewImmediate(view) } }
        panel = null
        window = null
        shownId = null
    }

    private fun show(context: Context, id: String, request: Map<String, Any?>) {
        val localized = NativeLanguage.context(context)
        val rtl = localized.resources.configuration.layoutDirection == View.LAYOUT_DIRECTION_RTL
        fun dp(value: Int): Int = (value * context.resources.displayMetrics.density + 0.5f).toInt()
        fun background(color: Int, focused: Boolean = false) = GradientDrawable().apply {
            setColor(color)
            cornerRadius = dp(12).toFloat()
            setStroke(dp(if (focused) 3 else 1), Color.parseColor(if (focused) "#9DE9FF" else "#39484D"))
        }
        val root = LinearLayout(localized).apply {
            layoutDirection = if (rtl) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
            orientation = LinearLayout.VERTICAL
            setPadding(dp(24), dp(20), dp(24), dp(20))
            background = background(Color.parseColor("#181C1D"))
            elevation = dp(12).toFloat()
            isFocusable = false
        }
        fun label(value: String, size: Float, color: String, bold: Boolean = false): TextView =
            TextView(localized).apply {
                textDirection = View.TEXT_DIRECTION_FIRST_STRONG
                gravity = if (rtl) Gravity.RIGHT else Gravity.LEFT
                text = value; textSize = size; setTextColor(Color.parseColor(color))
                if (bold) setTypeface(typeface, Typeface.BOLD)
                maxLines = 3; ellipsize = TextUtils.TruncateAt.END
                setPadding(0, 0, 0, dp(8))
            }.also { root.addView(it) }
        label("CrossBeam · " + localized.getString(R.string.cb_lang_incoming), 16f, "#8ADCF2", true)
        label((request["peerName"] as? String ?: localized.getString(R.string.cb_lang_nearby)).take(80), 27f, "#FDFDFE", true)
        val names = (request["fileNames"] as? List<*>)?.filterIsInstance<String>().orEmpty()
        val bytes = (request["sizeBytes"] as? Number)?.toLong() ?: 0L
        val fileCount = localized.resources.getQuantityString(R.plurals.cb_lang_files, names.size, names.size)
        val fileSize = android.text.format.Formatter.formatFileSize(localized, bytes)
        label("$fileCount · \u2068$fileSize\u2069", 20f, "#D1DADD")
        label(names.take(2).joinToString("\n").take(180) + if (names.size > 2) "\n" + localized.resources.getQuantityString(R.plurals.cb_lang_more, names.size - 2, names.size - 2) else "", 18f, "#B9C5C9")
        val countdown = label(localized.getString(R.string.cb_lang_waiting), 18f, "#B9C5C9")
        val buttons = LinearLayout(localized).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = root.layoutDirection }
        root.addView(buttons)
        fun action(title: String, accept: Boolean): Button = Button(localized).apply {
            text = title; isAllCaps = false; textSize = 20f; setTextColor(Color.WHITE)
            isFocusable = true
            background = StateListDrawable().apply {
                addState(intArrayOf(android.R.attr.state_focused), background(Color.parseColor("#176982"), true))
                addState(intArrayOf(), background(Color.parseColor(if (accept) "#087EA4" else "#343D40")))
            }
            setOnClickListener {
                if (CrossBeamEngine.isIncomingPending(id)) CrossBeamEngine.onNotificationAction(id, accept)
                remove()
            }
            setOnKeyListener { _, key, event ->
                if (key == KeyEvent.KEYCODE_BACK && event.action == KeyEvent.ACTION_UP) {
                    remove()
                    true
                } else key == KeyEvent.KEYCODE_BACK
            }
        }.also { button ->
            val params = LinearLayout.LayoutParams(0, dp(60), 1f).apply { marginEnd = dp(8) }
            buttons.addView(button, params)
        }
        val decline = action(localized.getString(R.string.cb_lang_decline), false)
        val accept = action(localized.getString(R.string.cb_lang_accept), true)
        decline.id = View.generateViewId(); accept.id = View.generateViewId()
        if (rtl) {
            decline.nextFocusLeftId = accept.id; accept.nextFocusRightId = decline.id
        } else {
            decline.nextFocusRightId = accept.id; accept.nextFocusLeftId = decline.id
        }
        val manager = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        val width = minOf(dp(540), (context.resources.displayMetrics.widthPixels - dp(48)).coerceAtLeast(dp(200)))
        val params = WindowManager.LayoutParams(
            width, WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply { gravity = Gravity.TOP or (if (rtl) Gravity.LEFT else Gravity.RIGHT); x = dp(24); y = dp(24); title = "CrossBeam incoming transfer" }
        window = manager
        panel = root
        manager.addView(root, params)
        shownId = id
        decline.requestFocus() // Never make acceptance the default focused action.
        val deadline = (request["requestedAt"] as? Number)?.toLong()?.plus(120_000L) ?: (System.currentTimeMillis() + 120_000L)
        tick = object : Runnable {
            override fun run() {
                if (!enabled(context) || CrossBeamEngine.tvForeground || !CrossBeamEngine.isIncomingPending(id)) {
                    remove(); return
                }
                val seconds = ((deadline - System.currentTimeMillis()).coerceAtLeast(0L) + 999) / 1000
                if (seconds == 0L) { remove(); return }
                countdown.text = localized.getString(R.string.cb_lang_waiting) + " · " + "%d:%02d".format(seconds / 60, seconds % 60)
                main.postDelayed(this, 1000)
            }
        }.also { main.post(it) }
    }
}
