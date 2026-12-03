package com.crossbeam.nativebridge

import android.content.Context
import android.content.res.Configuration
import java.util.Locale

/** Native background surfaces use the same preference even before JS starts. */
internal object NativeLanguage {
    private const val PREF = "crossbeam_language"
    private val supported = setOf("system", "en", "ur", "hi", "ar", "es", "pt-BR", "zh-Hans")
    fun deviceLocale(context: Context): String = context.resources.configuration.locales[0].toLanguageTag()
    fun setPreference(context: Context, preference: String) {
        require(preference in supported) { "Unsupported language" }
        context.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString("language", preference).apply()
    }
    private fun resolve(tag: String): String {
        val value = tag.replace('_', '-').lowercase(Locale.ROOT)
        return when (value.substringBefore('-')) {
            "pt" -> "pt-BR"
            "zh" -> if (value.contains("hant") || value.split('-').any { it in setOf("tw", "hk", "mo") }) "en" else "zh-Hans"
            "ur", "hi", "ar", "es" -> value.substringBefore('-')
            else -> "en"
        }
    }
    fun context(context: Context): Context {
        val pref = context.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString("language", "system") ?: "system"
        val tag = if (pref == "system") resolve(deviceLocale(context)) else if (pref in supported) pref else "en"
        val locale = Locale.forLanguageTag(tag)
        val config = Configuration(context.resources.configuration)
        config.setLocale(locale)
        return context.createConfigurationContext(config)
    }
    fun text(context: Context, id: Int): String = context(context).getString(id)
}
