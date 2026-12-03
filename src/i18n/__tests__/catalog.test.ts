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
