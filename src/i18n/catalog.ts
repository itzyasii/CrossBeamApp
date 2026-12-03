import { APPROVAL_TRANSLATIONS } from "./approvalTranslations";
import { LOCALE_REGISTRY } from "./registry";
import { DICTIONARIES } from "./dictionaries";
import { EXPANSION } from "./expansion";
import { URDU_SETTINGS } from "./urduSettings";
import { ARABIC_SETTINGS } from "./arabicSettings";
import { ARABIC_DEVICES } from "./arabicDevices";
import { ARABIC_HISTORY } from "./arabicHistory";
import { ARABIC_DRAWER } from "./arabicDrawer";
import { ARABIC_PAIRING } from "./arabicPairing";
import { URDU_DEVICES } from "./urduDevices";
import { URDU_DRAWER } from "./urduDrawer";
import { URDU_HISTORY } from "./urduHistory";
import { URDU_PAIRING } from "./urduPairing";
import { PERSIAN_PAIRING } from "./persianPairing";
import { PERSIAN_HISTORY } from "./persianHistory";
import { PERSIAN_DRAWER } from "./persianDrawer";
import { PERSIAN_DEVICES } from "./persianDevices";
import { PERSIAN_SETTINGS } from "./persianSettings";
import { PASHTO_PAIRING } from "./pashtoPairing";
import { PASHTO_HISTORY } from "./pashtoHistory";
import { PASHTO_DRAWER } from "./pashtoDrawer";
import { PASHTO_DEVICES } from "./pashtoDevices";
import { PASHTO_SETTINGS } from "./pashtoSettings";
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
  if (base === "pa") return "en";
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
  const lookup = (key: string) => Object.prototype.hasOwnProperty.call(APPROVAL_TRANSLATIONS[language] ?? {}, key) ? APPROVAL_TRANSLATIONS[language][key] : language === "ps" && Object.prototype.hasOwnProperty.call(PASHTO_PAIRING, key) ? PASHTO_PAIRING[key] : language === "ps" && Object.prototype.hasOwnProperty.call(PASHTO_HISTORY, key) ? PASHTO_HISTORY[key] : language === "ps" && Object.prototype.hasOwnProperty.call(PASHTO_DRAWER, key) ? PASHTO_DRAWER[key] : language === "ps" && Object.prototype.hasOwnProperty.call(PASHTO_DEVICES, key) ? PASHTO_DEVICES[key] : language === "ps" && Object.prototype.hasOwnProperty.call(PASHTO_SETTINGS, key) ? PASHTO_SETTINGS[key] : language === "fa" && Object.prototype.hasOwnProperty.call(PERSIAN_PAIRING, key) ? PERSIAN_PAIRING[key] : language === "fa" && Object.prototype.hasOwnProperty.call(PERSIAN_HISTORY, key) ? PERSIAN_HISTORY[key] : language === "fa" && Object.prototype.hasOwnProperty.call(PERSIAN_DRAWER, key) ? PERSIAN_DRAWER[key] : language === "fa" && Object.prototype.hasOwnProperty.call(PERSIAN_DEVICES, key) ? PERSIAN_DEVICES[key] : language === "fa" && Object.prototype.hasOwnProperty.call(PERSIAN_SETTINGS, key) ? PERSIAN_SETTINGS[key] : language === "ar" && Object.prototype.hasOwnProperty.call(ARABIC_PAIRING, key) ? ARABIC_PAIRING[key] : language === "ar" && Object.prototype.hasOwnProperty.call(ARABIC_DRAWER, key) ? ARABIC_DRAWER[key] : language === "ar" && Object.prototype.hasOwnProperty.call(ARABIC_HISTORY, key) ? ARABIC_HISTORY[key] : language === "ar" && Object.prototype.hasOwnProperty.call(ARABIC_DEVICES, key) ? ARABIC_DEVICES[key] : language === "ar" && Object.prototype.hasOwnProperty.call(ARABIC_SETTINGS, key) ? ARABIC_SETTINGS[key] : language === "ur" && Object.prototype.hasOwnProperty.call(URDU_PAIRING, key) ? URDU_PAIRING[key] : language === "ur" && Object.prototype.hasOwnProperty.call(URDU_HISTORY, key) ? URDU_HISTORY[key] : language === "ur" && Object.prototype.hasOwnProperty.call(URDU_DRAWER, key) ? URDU_DRAWER[key] : language === "ur" && Object.prototype.hasOwnProperty.call(URDU_DEVICES, key) ? URDU_DEVICES[key] : language === "ur" && Object.prototype.hasOwnProperty.call(URDU_SETTINGS, key) ? URDU_SETTINGS[key] : Object.prototype.hasOwnProperty.call(dictionary, key) ? dictionary[key] : undefined;
  const alternate = source === source.toUpperCase() ? source.charAt(0) + source.slice(1).toLowerCase() : source;
  return lookup(source) ?? lookup(alternate) ?? source;
}
export const isRtl = (language: Language) => available.some(item => item.id === language && item.rtl);

export type MessageValues = Readonly<Record<string, string | number>>;

/** Interpolate after translation, never translate user-owned values. */
export function formatMessage(language: Language, source: string, values: MessageValues = {}): string {
  return interpolate(language, translate(language, source), values);
}

// At most one formatter per supported locale; cache unavailable constructors too.
const numberFormatters = new Map<Language, Intl.NumberFormat | null>();
const pluralFormatters = new Map<Language, Intl.PluralRules | null>();
let numberConstructor: typeof Intl.NumberFormat | undefined;
let pluralConstructor: typeof Intl.PluralRules | undefined;

function localizedNumber(language: Language, value: number): string {
  const ctor = typeof Intl !== "undefined" ? Intl.NumberFormat : undefined;
  if (numberConstructor !== ctor) {
    numberFormatters.clear();
    numberConstructor = ctor;
  }
  if (!numberFormatters.has(language)) {
    let formatter: Intl.NumberFormat | null = null;
    try { if (typeof ctor === "function") formatter = new ctor(language); } catch { /* Optional on Hermes. */ }
    numberFormatters.set(language, formatter);
  }
  try { return numberFormatters.get(language)?.format(value) ?? String(value); }
  catch { return String(value); }
}

function interpolate(language: Language, template: string, values: MessageValues): string {
  return template.replace(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g, (token, key: string) => {
    if (!Object.prototype.hasOwnProperty.call(values, key)) return token;
    const value = values[key];
    return typeof value === "number" ? localizedNumber(language, value) : value;
  });
}

const QUANTITY_KEYS: Readonly<Record<string, string>> = {
  "{count} items ready": "items",
  "{count} found": "found",
  "{count} saved": "saved",
  "{count} active transfers": "active",
  "{count} sec": "seconds",
};

/** Cardinal categories for integer UI counts when Hermes lacks Intl.PluralRules. */
export function selectPluralCategory(language: Language, count: number): Intl.LDMLPluralRule {
  const ctor = typeof Intl !== "undefined" ? Intl.PluralRules : undefined;
  if (pluralConstructor !== ctor) {
    pluralFormatters.clear();
    pluralConstructor = ctor;
  }
  if (!pluralFormatters.has(language)) {
    let formatter: Intl.PluralRules | null = null;
    try {
      if (typeof ctor === "function" && ctor.supportedLocalesOf([language]).length) formatter = new ctor(language);
    } catch { /* Offline cardinal rules remain available. */ }
    pluralFormatters.set(language, formatter);
  }
  try {
    const formatter = pluralFormatters.get(language);
    if (formatter) return formatter.select(count);
  } catch { /* Use offline cardinal rules. */ }
  const n = Math.abs(count);
  const integer = Number.isInteger(n);
  const mod10 = n % 10;
  const mod100 = n % 100;
  const base = language.split("-")[0];
  if (base === "ar") {
    if (n === 0) return "zero";
    if (n === 1) return "one";
    if (n === 2) return "two";
    if (integer && mod100 >= 3 && mod100 <= 10) return "few";
    if (integer && mod100 >= 11 && mod100 <= 99) return "many";
    return "other";
  }
  if (base === "ru" || base === "uk") {
    if (!integer) return "other";
    if (mod10 === 1 && mod100 !== 11) return "one";
    if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return "few";
    return "many";
  }
  if (base === "pl") {
    if (!integer) return "other";
    if (n === 1) return "one";
    if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return "few";
    return "many";
  }
  if (base === "cs") {
    if (!integer) return "many";
    return n === 1 ? "one" : n >= 2 && n <= 4 ? "few" : "other";
  }
  if (base === "ro") {
    if (n === 1) return "one";
    return !integer || n === 0 || (mod100 >= 1 && mod100 <= 19) ? "few" : "other";
  }
  if (["zh", "ja", "ko", "id", "vi", "th", "ms", "my", "km", "lo"].includes(base)) return "other";
  if (base === "fil") return integer && ![4, 6, 9].includes(mod10) ? "one" : "other";
  if (["fr", "hi", "bn", "gu", "fa", "pa", "kn", "si"].includes(base) || language === "pt-BR") {
    return n === 0 || n === 1 ? "one" : "other";
  }
  return n === 1 ? "one" : "other";
}

/** Select a full phrase with CLDR plural rules, then interpolate localized numbers. */
export function formatCount(language: Language, source: string, count: number, values: MessageValues = {}, singularSource = source): string {
  const category = selectPluralCategory(language, count);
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
