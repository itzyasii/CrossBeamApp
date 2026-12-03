import { LOCALE_REGISTRY } from "./registry";
import { DICTIONARIES } from "./dictionaries";
import { EXPANSION } from "./expansion";
import { FILE_PLURALS, QUANTITY_PLURALS } from "./plurals";

export type Language = typeof LOCALE_REGISTRY[number]["id"];
export type LanguagePreference = Language | "system";
const available = LOCALE_REGISTRY;
export const LANGUAGES = [
  { id: "system", name: "System language", englishName: "System language" } as const,
  ...available,
];

export function resolveLanguage(locale: string): Language {
  const normalized = locale.replace(/_/g, "-").toLowerCase();
  const parts = normalized.split("-");
  const base = parts[0];
  if (base === "pt") return parts.includes("pt") && parts.slice(1).includes("pt") ? "pt-PT" : "pt-BR";
  if (base === "zh") return /hant|-(tw|hk|mo)(-|$)/.test(normalized) ? "zh-Hant" : "zh-Hans";
  if (base === "pa") return parts.includes("arab") || parts.includes("pk") ? "pa-Arab" : "pa-Guru";
  if (base === "es") return normalized === "es" ? "es" : parts.includes("es") && parts.slice(1).includes("es") ? "es-ES" : "es-419";
  if (base === "tl") return "fil";
  if (base === "in") return "id";
  return available.find(item => item.id.toLowerCase() === normalized)?.id
    ?? available.find(item => item.id === base)?.id
    ?? "en";
}
export function normalizePreference(value: unknown): LanguagePreference {
  return LANGUAGES.some(item => item.id === value) ? value as LanguagePreference : "system";
}
export function translate(language: Language, source: string): string {
  if (language === "en") return source;
  const dictionary = EXPANSION[language] ?? DICTIONARIES[language] ?? (language === "es-ES" || language === "es-419" ? DICTIONARIES.es : undefined);
  if (!dictionary) return source;
  const lookup = (key: string) => Object.prototype.hasOwnProperty.call(dictionary, key) ? dictionary[key] : undefined;
  const alternate = source === source.toUpperCase() ? source.charAt(0) + source.slice(1).toLowerCase() : source;
  return lookup(source) ?? lookup(alternate) ?? source;
}
export const isRtl = (language: Language) => available.some(item => item.id === language && item.rtl);

export type MessageValues = Readonly<Record<string, string | number>>;

/** Interpolate after translation, never translate user-owned values. */
export function formatMessage(language: Language, source: string, values: MessageValues = {}): string {
  return interpolate(language, translate(language, source), values);
}

function interpolate(language: Language, template: string, values: MessageValues): string {
  const numberFormat = new Intl.NumberFormat(language);
  return template.replace(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g, (token, key: string) => {
    if (!Object.prototype.hasOwnProperty.call(values, key)) return token;
    const value = values[key];
    return typeof value === "number" ? numberFormat.format(value) : value;
  });
}

const QUANTITY_KEYS: Readonly<Record<string, string>> = {
  "{count} items ready": "items",
  "{count} found": "found",
  "{count} saved": "saved",
  "{count} active transfers": "active",
  "{count} sec": "seconds",
};

/** Select a full phrase with CLDR plural rules, then interpolate localized numbers. */
export function formatCount(language: Language, source: string, count: number, values: MessageValues = {}, singularSource = source): string {
  const category = new Intl.PluralRules(language).select(count);
  const forms = source === "{count} files"
    ? FILE_PLURALS[language]
    : QUANTITY_PLURALS[language]?.[QUANTITY_KEYS[source]];
  if (forms) return interpolate(language, forms[category] ?? forms.other, { ...values, count });
  const variant = source + "#" + category;
  const translated = translate(language, variant);
  const other = source + "#other";
  const translatedOther = translate(language, other);
  const template = translated !== variant ? translated
    : translatedOther !== other ? translatedOther
    : translate(language, category === "one" ? singularSource : source);
  return interpolate(language, template, { ...values, count });
}
