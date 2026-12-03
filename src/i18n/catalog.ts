import { LOCALE_REGISTRY } from "./registry";
import { DICTIONARIES } from "./dictionaries";

type AvailableLocale = Extract<typeof LOCALE_REGISTRY[number], { status: "available" }>;
export type Language = AvailableLocale["id"];
export type LanguagePreference = Language | "system";
const available = LOCALE_REGISTRY.filter((item): item is AvailableLocale => item.status === "available");
export const LANGUAGES = [
  { id: "system", name: "System language", englishName: "System language" } as const,
  ...available,
];

export function resolveLanguage(locale: string): Language {
  const normalized = locale.replace(/_/g, "-").toLowerCase();
  const base = normalized.split("-")[0];
  if (base === "pt") return "pt-BR";
  if (base === "zh" && !/hant|-(tw|hk|mo)(-|$)/.test(normalized)) return "zh-Hans";
  if (base === "ur" || base === "hi" || base === "ar" || base === "es") return base;
  return "en";
}
export function normalizePreference(value: unknown): LanguagePreference {
  return LANGUAGES.some(item => item.id === value) ? value as LanguagePreference : "system";
}
export function translate(language: Language, source: string): string {
  if (language === "en") return source;
  const dictionary = DICTIONARIES[language];
  if (!dictionary) return source;
  const lookup = (key: string) => Object.prototype.hasOwnProperty.call(dictionary, key) ? dictionary[key] : undefined;
  const alternate = source === source.toUpperCase() ? source.charAt(0) + source.slice(1).toLowerCase() : source;
  return lookup(source) ?? lookup(alternate) ?? source;
}
export const isRtl = (language: Language) => available.some(item => item.id === language && item.rtl);
