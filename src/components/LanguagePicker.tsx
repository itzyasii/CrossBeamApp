import { Message } from "@/i18n/Message";
import { layoutDirection } from "@/i18n/rtl";
import React, { useMemo, useState, useCallback } from "react";
import { Alert, Keyboard, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Check, ChevronDown, Globe, Search, X } from "lucide-react-native";
import { FocusablePressable } from "@/components/FocusablePressable";
import { LANGUAGES } from "@/i18n/catalog";
import { LOCALE_REGISTRY } from "@/i18n/registry";
import { useLanguage } from "@/i18n/useLanguage";
import { useAppStore } from "@/store";
import { useTheme } from "@/hooks/useTheme";

const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
const searchIndex = LANGUAGES.map(item => ({ item, terms: [item.name, item.englishName, item.id].map(fold) }));

export function LanguagePicker() {
  const { colors } = useTheme();
  const { preference, t, rtl } = useLanguage();
  const save = useAppStore(state => state.setLanguagePreference);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const selected = LANGUAGES.find(item => item.id === preference);
  const isPreview = (id: string) => LOCALE_REGISTRY.some(locale => locale.id === id && locale.status === "preview");
  const selectedName = preference === "system" ? t("System language") : selected?.name ?? "English";
  const matches = useMemo(() => {
    const q = fold(query.trim());
    const systemName = fold(t("System language"));
    return searchIndex.filter(({ item, terms }) => terms.some(term => term.includes(q)) || (item.id === "system" && systemName.includes(q)))
      .sort((a, b) => {
        if (a.item.id === "system") return b.item.id === "system" ? 0 : -1;
        if (b.item.id === "system") return 1;
        const rank = (entry: typeof a) => entry.terms.some(term => term.startsWith(q)) ? 0 : 1;
        return rank(a) - rank(b) || a.item.englishName.localeCompare(b.item.englishName);
      }).map(({ item }) => item);
  }, [query, t]);
  const close = useCallback(() => { Keyboard.dismiss(); setOpen(false); setQuery(""); }, []);

  return (
    <View style={[S.root, layoutDirection(rtl)]}>
      <FocusablePressable accessibilityRole="button" accessibilityLabel={t("Language")} accessibilityState={{ expanded: open }} onPress={() => open ? close() : setOpen(true)}
        style={[S.trigger, { backgroundColor: colors.surfaceHover, borderColor: open ? colors.accent : colors.borderStrong }]}>
        <Globe size={22} color={colors.accentLight} />
        <View style={S.copy}>
          <Text style={[S.title, { color: colors.textPrimary }]}>{selectedName}</Text>
          <Message style={[S.subtitle, { color: colors.textSecondary }]} message="Choose your app language." />
        </View>
        <ChevronDown size={22} color={colors.textSecondary} style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }} />
      </FocusablePressable>
      {open && (
        <View style={[S.dropdown, { backgroundColor: colors.backgroundElevated, borderColor: colors.borderStrong }]}>
          <View style={[S.search, { borderColor: colors.borderStrong }]}>
            <Search size={20} color={colors.textMuted} />
            <TextInput
              accessibilityLabel={t("Search languages")}
              placeholder={t("Search languages")}
              placeholderTextColor={colors.textMuted}
              value={query}
              onChangeText={setQuery}
              autoFocus={false}
              autoCorrect={false}
              autoCapitalize="none"
              style={[S.input, { color: colors.textPrimary, textAlign: rtl ? "right" : "left" }]}
            />
            {!!query && <FocusablePressable accessibilityLabel={t("Clear search")} onPress={() => setQuery("")} style={S.clear}><X size={20} color={colors.textSecondary} /></FocusablePressable>}
          </View>
          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={S.results}>
            {matches.map(item => (
              <FocusablePressable key={item.id} accessibilityRole="radio" accessibilityState={{ checked: preference === item.id, disabled: saving }} disabled={saving}
                onPress={async () => {
                  setSaving(true);
                  try { await save(item.id); close(); }
                  catch { Alert.alert(t("Could not save language"), t("Try again")); }
                  finally { setSaving(false); }
                }}
                style={[S.option, { backgroundColor: preference === item.id ? colors.accentHighlight : colors.backgroundElevated }]}>
                <View style={S.copy}>
                  <Text style={[S.title, { color: colors.textPrimary }]}>{item.id === "system" ? t("System language") : item.name}</Text>
                  {item.id !== "system" && item.name !== item.englishName && <Text style={[S.subtitle, { color: colors.textSecondary }]}>{item.englishName}</Text>}
                </View>
                {preference === item.id && <Check size={22} color={colors.accentLight} />}
              </FocusablePressable>
            ))}
            {!matches.length && <Text style={[S.empty, { color: colors.textSecondary }]}>{t("No languages found")}</Text>}
          </ScrollView>
          {matches.some(item => isPreview(item.id)) && <Text style={[S.notice, { color: colors.textMuted }]}>{t("Partial translation · English fallback")}</Text>}
        </View>
      )}
    </View>
  );
}

const S = StyleSheet.create({
  root: { gap: 8 },
  trigger: { minHeight: Platform.isTV ? 72 : 60, borderWidth: 1, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontSize: Platform.isTV ? 20 : 16, fontWeight: "700" },
  subtitle: { fontSize: Platform.isTV ? 17 : 14, lineHeight: Platform.isTV ? 27 : 23 },
  dropdown: { borderWidth: 1, borderRadius: 16, padding: 8, gap: 8 },
  search: { minHeight: Platform.isTV ? 58 : 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 9 },
  input: { flex: 1, minWidth: 0, fontSize: Platform.isTV ? 20 : 16, paddingVertical: 8 },
  clear: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  results: { maxHeight: Platform.isTV ? 300 : 320 },
  notice: { fontSize: Platform.isTV ? 15 : 12, paddingHorizontal: 8, paddingBottom: 4, textAlign: "center" },
  option: { minHeight: Platform.isTV ? 64 : 52, padding: 12, borderRadius: 10, flexDirection: "row", alignItems: "center", gap: 10 },
  empty: { padding: 16, textAlign: "center" },
});
