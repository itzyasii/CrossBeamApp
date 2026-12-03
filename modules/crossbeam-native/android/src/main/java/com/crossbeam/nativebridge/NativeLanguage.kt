package com.crossbeam.nativebridge

import android.content.Context
import android.content.res.Configuration
import java.util.Locale

/** Native background surfaces use the same preference even before JS starts. */
internal object NativeLanguage {
    private const val PREF = "crossbeam_language"
    private val supported = setOf("system", "en", "ur", "hi", "ar", "es", "pt-BR", "zh-Hans", "bn", "id", "vi", "fil", "th", "de", "fr", "it", "ta", "te", "mr", "gu", "ml", "kn", "ne", "si", "ps", "ms", "my", "km", "lo", "es-ES", "es-419", "pl", "ro", "nl", "pt-PT", "cs", "el", "sv", "hu", "ja", "ko", "tr", "ru", "uk", "fa", "zh-Hant")
    fun deviceLocale(context: Context): String = context.resources.configuration.locales[0].toLanguageTag()
    fun setPreference(context: Context, preference: String) {
        require(preference in supported) { "Unsupported language" }
        context.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString("language", if (CrossBeamEngine.isAndroidTv(context)) "en" else preference).apply()
    }
    private fun resolve(tag: String): String {
        val value = tag.replace('_', '-').lowercase(Locale.ROOT)
        val parts = value.split('-')
        val base = parts.first()
        return when (base) {
            "pt" -> if ("pt" in parts.drop(1)) "pt-PT" else "pt-BR"
            "zh" -> if ("hant" in parts || parts.any { it in setOf("tw", "hk", "mo") }) "zh-Hant" else "zh-Hans"
            "pa" -> "en"
            "es" -> if (value == "es") "es" else if ("es" in parts.drop(1)) "es-ES" else "es-419"
            "tl" -> "fil"
            "in" -> "id"
            else -> supported.firstOrNull { it != "system" && it.lowercase(Locale.ROOT) == value }
                ?: base.takeIf { it in supported && it != "system" } ?: "en"
        }
    }
    fun context(context: Context): Context {
        val pref = context.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString("language", "system") ?: "system"
        val tag = if (CrossBeamEngine.isAndroidTv(context)) "en" else if (pref == "system") resolve(deviceLocale(context)) else if (pref in supported) pref else "en"
        val locale = Locale.forLanguageTag(tag)
        val config = Configuration(context.resources.configuration)
        config.setLocale(locale)
        return context.createConfigurationContext(config)
    }
    fun text(context: Context, id: Int): String = context(context).getString(id)
}
