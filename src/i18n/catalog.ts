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

export type MessageValues = Readonly<Record<string, string | number>>;

/** Interpolate after translation, never translate user-owned values. */
export function formatMessage(language: Language, source: string, values: MessageValues = {}): string {
  const numberFormat = new Intl.NumberFormat(language);
  return translate(language, source).replace(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g, (token, key: string) => {
    if (!Object.prototype.hasOwnProperty.call(values, key)) return token;
    const value = values[key];
    return typeof value === "number" ? numberFormat.format(value) : value;
  });
}

/** Locale-specific plural variants use source + "#category"; missing variants use the base message. */
export function formatCount(language: Language, source: string, count: number, values: MessageValues = {}, singularSource = source): string {
  const category = new Intl.PluralRules(language).select(count);
  const variant = source + "#" + category;
  const selected = translate(language, variant) === variant ? (count === 1 ? singularSource : source) : variant;
  return formatMessage(language, selected, { ...values, count });
}
