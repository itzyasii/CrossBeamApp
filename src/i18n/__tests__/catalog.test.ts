import {
  resolveLanguage,
  translate,
  normalizePreference,
  isRtl,
} from "../catalog";
test("device locales and fallback", () => {
  expect(resolveLanguage("ur_PK")).toBe("ur");
  expect(resolveLanguage("pt-BR")).toBe("pt-BR");
  expect(resolveLanguage("zh-CN")).toBe("zh-Hans");
  expect(resolveLanguage("zh-TW")).toBe("zh-Hant");
  expect(resolveLanguage("fr-FR")).toBe("fr");
  expect(resolveLanguage("pa-PK")).toBe("en");
  expect(resolveLanguage("pa-IN")).toBe("en");
  expect(resolveLanguage("pt-PT")).toBe("pt-PT");
  expect(resolveLanguage("es-MX")).toBe("es-419");
  expect(resolveLanguage("es-ES")).toBe("es-ES");
  expect(resolveLanguage("tl-PH")).toBe("fil");
  expect(normalizePreference("invalid")).toBe("system");
});
test("translation and missing-key fallback", () => {
  expect(translate("es", "Settings")).toBe("Ajustes");
  expect(translate("ur", "untranslated")).toBe("untranslated");
  expect(isRtl("ar")).toBe(true);
  expect(isRtl("en")).toBe(false);
});

import { LANGUAGES } from "../catalog";
import { LOCALE_REGISTRY, TARGET_LOCALE_COUNT } from "../registry";
import { DICTIONARIES } from "../dictionaries";
import { EXPANSION } from "../expansion";

test("market registry includes unique selectable locales", () => {
  expect(TARGET_LOCALE_COUNT).toBe(45);
  expect(new Set(LOCALE_REGISTRY.map((item) => item.id)).size).toBe(
    TARGET_LOCALE_COUNT,
  );
  expect(LANGUAGES).toHaveLength(46);
  for (const locale of LOCALE_REGISTRY) {
    expect(normalizePreference(locale.id)).toBe(locale.id);
  }
  expect(
    LOCALE_REGISTRY.filter((item) => item.rtl).map((item) => item.id),
  ).toEqual(["ur", "ar", "ps", "fa"]);
});

test("existing locale dictionaries retain all original keys", () => {
  const keys = Object.keys(DICTIONARIES.es).sort();
  expect(keys.length).toBeGreaterThanOrEqual(110);
  for (const dictionary of Object.values(DICTIONARIES)) {
    expect(Object.keys(dictionary).sort()).toEqual(keys);
    expect(
      Object.values(dictionary).every((value) => value.trim().length > 0),
    ).toBe(true);
  }
  expect(translate("es", "HOME")).toBe("Inicio");
  expect(translate("ur", "Search languages")).toBe("زبانیں تلاش کریں");
  expect(translate("zh-Hans", "Nearby devices")).toBe("附近设备");
  expect(translate("es", "constructor")).toBe("constructor");
});

test("all preview locales have core translations or an explicit Spanish regional fallback", () => {
  expect(Object.keys(EXPANSION)).toHaveLength(36);
  for (const locale of LOCALE_REGISTRY.filter(
    (item) => item.status === "preview",
  )) {
    expect(translate(locale.id, "Settings")).not.toBe("Settings");
    expect(translate(locale.id, "Language")).not.toBe("Language");
    expect(translate(locale.id, "unknown-key")).toBe("unknown-key");
  }
  expect(translate("de", "Settings")).toBe("Einstellungen");
  expect(translate("zh-Hant", "Settings")).toBe("設定");
});

import { formatCount, formatMessage, selectPluralCategory } from "../catalog";

describe("Hermes runtime without Intl plural rules", () => {
  const descriptor = Object.getOwnPropertyDescriptor(Intl, "PluralRules");
  beforeEach(() => {
    Object.defineProperty(Intl, "PluralRules", {
      configurable: true,
      value: undefined,
    });
  });
  afterEach(() => {
    if (descriptor) Object.defineProperty(Intl, "PluralRules", descriptor);
    else Reflect.deleteProperty(Intl, "PluralRules");
  });
  test("device and transfer counts do not crash in any selectable locale", () => {
    for (const locale of LOCALE_REGISTRY) {
      for (const value of [0, 1, 2, 3, 5, 11, 21, 22, 100]) {
        for (const source of [
          "{count} files",
          "{count} found",
          "{count} saved",
          "{count} items ready",
          "{count} active transfers",
          "{count} sec",
        ]) {
          const result = formatCount(locale.id, source, value);
          expect(result).not.toContain("{count}");
          expect(result.length).toBeGreaterThan(0);
        }
      }
    }
  });
  test("offline cardinal rules preserve common grammatical categories", () => {
    expect(
      [0, 1, 2, 3, 11, 100].map((n) => selectPluralCategory("ar", n)),
    ).toEqual(["zero", "one", "two", "few", "many", "other"]);
    expect(
      [1, 2, 5, 11, 21, 22].map((n) => selectPluralCategory("ru", n)),
    ).toEqual(["one", "few", "many", "many", "one", "few"]);
    expect([1, 2, 5, 21, 22].map((n) => selectPluralCategory("pl", n))).toEqual(
      ["one", "few", "many", "many", "few"],
    );
    expect(
      [0, 1, 2, 20, 101].map((n) => selectPluralCategory("ro", n)),
    ).toEqual(["few", "one", "few", "other", "few"]);
    expect(formatCount("en", "{count} files", 1)).toBe("1 file");
    expect(formatCount("ru", "{count} files", 22)).toBe("22 файла");
  });
});

test("message formatting survives unavailable Intl.NumberFormat", () => {
  const descriptor = Object.getOwnPropertyDescriptor(Intl, "NumberFormat");
  try {
    Object.defineProperty(Intl, "NumberFormat", {
      configurable: true,
      value: undefined,
    });
    expect(formatMessage("en", "Version {version}", { version: 12 })).toBe(
      "Version 12",
    );
    expect(formatCount("en", "{count} files", 2)).toBe("2 files");
  } finally {
    if (descriptor) Object.defineProperty(Intl, "NumberFormat", descriptor);
    else Reflect.deleteProperty(Intl, "NumberFormat");
  }
});

test("Pashto screen and approval coverage and retired Punjabi preferences", () => {
  for (const key of [
    "Settings",
    "Choose a device",
    "History",
    "Report a bug",
    "Scan a device",
    "Receive files",
    "Accept & always allow",
    "Enough space available",
  ]) {
    expect(translate("ps", key)).not.toBe(key);
  }
  expect(normalizePreference("pa-Arab")).toBe("system");
  expect(normalizePreference("pa-Guru")).toBe("system");
  expect(
    formatMessage("ps", "Sent to {device}", { device: "Samsung A52" }),
  ).toContain("Samsung A52");
});
