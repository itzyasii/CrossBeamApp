import { useEffect, useState } from "react";
import { AppState, NativeModules, Platform } from "react-native";
import { useAppStore } from "@/store/appStore";
import { isRtl, normalizePreference, resolveLanguage, translate } from "./catalog";

function deviceLocale(): string {
  try {
    const native = Platform.OS === "android" ? NativeModules.I18nManager?.localeIdentifier : NativeModules.SettingsManager?.settings?.AppleLanguages?.[0];
    return native || Intl.DateTimeFormat().resolvedOptions().locale || "en";
  } catch { return "en"; }
}
export function useLanguage() {
  const preference = useAppStore(state => normalizePreference(state.languagePreference));
  const [locale, setLocale] = useState(deviceLocale);
  useEffect(() => {
    const sub = AppState.addEventListener("change", state => {
      if (state === "active") setLocale(deviceLocale());
    });
    return () => sub.remove();
  }, []);
  const language = preference === "system" ? resolveLanguage(locale) : preference;
  return { preference, language, rtl: isRtl(language), t: (source: string) => translate(language, source) };
}
