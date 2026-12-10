import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AppState, NativeModules, Platform } from "react-native";
import { useAppStore } from "@/store/appStore";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import {
  isRtl,
  normalizePreference,
  resolveLanguage,
  translate,
  formatMessage,
  formatCount,
  MessageValues,
  LanguagePreference,
  Language,
} from "./catalog";

function deviceLocale(): string {
  try {
    const native =
      Platform.OS === "android"
        ? NativeModules.I18nManager?.localeIdentifier
        : NativeModules.SettingsManager?.settings?.AppleLanguages?.[0];
    return native || Intl.DateTimeFormat().resolvedOptions().locale || "en";
  } catch {
    return "en";
  }
}
const LanguageContext = createContext<{
  preference: LanguagePreference;
  language: Language;
}>({ preference: "system", language: "en" });
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const savedPreference = useAppStore((state) =>
    normalizePreference(state.languagePreference),
  );
  // Android TV is English-only, independent of device locale or saved preference.
  const preference: LanguagePreference = Platform.isTV ? "en" : savedPreference;
  const loaded = useAppStore((state) => state.settingsLoaded);
  const [locale, setLocale] = useState(deviceLocale);
  useEffect(() => {
    if (Platform.isTV) return;
    let disposed = false;
    const refresh = () => {
      setLocale(deviceLocale());
      void nativeCrossBeam
        .getDeviceLocale()
        .then((value) => {
          if (!disposed && value) setLocale(value);
        })
        .catch(() => {});
    };
    refresh();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      disposed = true;
      sub.remove();
    };
  }, []);
  useEffect(() => {
    if (loaded)
      void nativeCrossBeam
        .setLanguagePreference(preference)
        .catch((error) =>
          console.warn("[Language] Native preference sync failed", error),
        );
  }, [loaded, preference]);
  const language =
    preference === "system" ? resolveLanguage(locale) : preference;
  const value = useMemo(
    () => ({ preference, language }),
    [preference, language],
  );
  return React.createElement(LanguageContext.Provider, { value }, children);
}
export function useLanguage() {
  const { preference, language } = useContext(LanguageContext);
  return useMemo(
    () => ({
      preference,
      language,
      rtl: isRtl(language),
      t: (source: string, values?: MessageValues) =>
        values
          ? formatMessage(language, source, values)
          : translate(language, source),
      count: (
        source: string,
        count: number,
        values?: MessageValues,
        singularSource?: string,
      ) => formatCount(language, source, count, values, singularSource),
    }),
    [preference, language],
  );
}
