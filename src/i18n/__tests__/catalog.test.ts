import { resolveLanguage, translate, normalizePreference, isRtl } from "../catalog";
test("device locales and fallback", () => {
  expect(resolveLanguage("ur_PK")).toBe("ur");
  expect(resolveLanguage("pt-BR")).toBe("pt-BR");
  expect(resolveLanguage("zh-CN")).toBe("zh-Hans");
  expect(resolveLanguage("zh-TW")).toBe("en");
  expect(resolveLanguage("fr-FR")).toBe("en");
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

test("market registry includes unique locales and keeps planned locales disabled", () => {
  expect(TARGET_LOCALE_COUNT).toBe(47);
  expect(new Set(LOCALE_REGISTRY.map(item => item.id)).size).toBe(TARGET_LOCALE_COUNT);
  expect(LANGUAGES).toHaveLength(8);
  for (const locale of LOCALE_REGISTRY) {
    expect(normalizePreference(locale.id)).toBe(locale.status === "available" ? locale.id : "system");
  }
  expect(LOCALE_REGISTRY.filter(item => item.rtl).map(item => item.id)).toEqual(expect.arrayContaining(["ur", "ar", "ps", "pa-Arab", "fa"]));
});

test("existing locale dictionaries retain all original keys", () => {
  const keys = Object.keys(DICTIONARIES.es).sort();
  expect(keys.length).toBeGreaterThanOrEqual(110);
  for (const dictionary of Object.values(DICTIONARIES)) {
    expect(Object.keys(dictionary).sort()).toEqual(keys);
    expect(Object.values(dictionary).every(value => value.trim().length > 0)).toBe(true);
  }
  expect(translate("es", "HOME")).toBe("Inicio");
  expect(translate("ur", "Search languages")).toBe("زبانیں تلاش کریں");
  expect(translate("zh-Hans", "Nearby devices")).toBe("附近设备");
  expect(translate("es", "constructor")).toBe("constructor");
});
