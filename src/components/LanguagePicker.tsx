import { Message } from "@/i18n/Message";
import { layoutDirection } from "@/i18n/rtl";
import React, {
  useMemo,
  useState,
  useCallback,
  useRef,
  useEffect,
} from "react";
import {
  Alert,
  Keyboard,
  Modal,
  Platform,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Check, ChevronDown, Globe, Search, X } from "lucide-react-native";
import { CrossBeamActivity } from "@/components/CrossBeamActivity";
import { FocusablePressable } from "@/components/FocusablePressable";
import { LANGUAGES, type LanguagePreference } from "@/i18n/catalog";
import { LOCALE_REGISTRY } from "@/i18n/registry";
import { useLanguage } from "@/i18n/useLanguage";
import { useAppStore } from "@/store";
import { useTheme } from "@/hooks/useTheme";

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
const searchIndex = LANGUAGES.map((item) => ({
  item,
  terms: [item.name, item.englishName, item.id].map(fold),
}));

export function LanguagePicker({
  onListTouchChange,
}: {
  onListTouchChange?: (active: boolean) => void;
}) {
  const { colors } = useTheme();
  const { preference, t, rtl } = useLanguage();
  const save = useAppStore((state) => state.setLanguagePreference);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const applyingRef = useRef(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const selected = LANGUAGES.find((item) => item.id === preference);
  const isPreview = (id: string) =>
    LOCALE_REGISTRY.some(
      (locale) => locale.id === id && locale.status === "preview",
    );
  const selectedName =
    preference === "system"
      ? t("System language")
      : (selected?.name ?? "English");
  const matches = useMemo(() => {
    const q = fold(query.trim());
    const systemName = fold(t("System language"));
    return searchIndex
      .filter(
        ({ item, terms }) =>
          terms.some((term) => term.includes(q)) ||
          (item.id === "system" && systemName.includes(q)),
      )
      .sort((a, b) => {
        if (a.item.id === "system") return b.item.id === "system" ? 0 : -1;
        if (b.item.id === "system") return 1;
        const rank = (entry: typeof a) =>
          entry.terms.some((term) => term.startsWith(q)) ? 0 : 1;
        return (
          rank(a) - rank(b) ||
          a.item.englishName.localeCompare(b.item.englishName)
        );
      })
      .map(({ item }) => item);
  }, [query, t]);
  const close = useCallback(() => {
    onListTouchChange?.(false);
    Keyboard.dismiss();
    setOpen(false);
    setQuery("");
  }, [onListTouchChange]);
  useEffect(() => () => onListTouchChange?.(false), [onListTouchChange]);

  const applyLanguage = async (id: LanguagePreference) => {
    if (applyingRef.current) return;
    if (id === preference) {
      close();
      return;
    }
    applyingRef.current = true;
    Keyboard.dismiss();
    setSaving(true);
    try {
      // Allow the branded modal to paint before persistence triggers a full UI update.
      await new Promise<void>((resolve) => setTimeout(resolve, 80));
      await Promise.all([
        save(id),
        new Promise<void>((resolve) => setTimeout(resolve, 620)),
      ]);
      if (mountedRef.current) close();
    } catch {
      if (mountedRef.current)
        Alert.alert(t("Could not save language"), t("Try again"));
    } finally {
      applyingRef.current = false;
      if (mountedRef.current) setSaving(false);
    }
  };

  return (
    <View style={[S.root, layoutDirection(rtl)]}>
      <FocusablePressable
        accessibilityRole="button"
        accessibilityLabel={t("Language")}
        accessibilityState={{ expanded: open, disabled: saving, busy: saving }}
        disabled={saving}
        onPress={() => {
          if (!applyingRef.current) {
            if (open) close();
            else setOpen(true);
          }
        }}
        style={[
          S.trigger,
          {
            backgroundColor: colors.surfaceHover,
            borderColor: open ? colors.accent : colors.borderStrong,
          },
        ]}
      >
        <Globe size={22} color={colors.accentLight} />
        <View style={S.copy}>
          <Text style={[S.title, { color: colors.textPrimary }]}>
            {selectedName}
          </Text>
          <Message
            style={[S.subtitle, { color: colors.textSecondary }]}
            message="Choose your app language."
          />
        </View>
        <ChevronDown
          size={22}
          color={colors.textSecondary}
          style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}
        />
      </FocusablePressable>
      <Modal
        visible={saving}
        transparent
        animationType="fade"
        onRequestClose={() => {}}
        statusBarTranslucent
      >
        <View style={S.loadingOverlay} accessibilityViewIsModal>
          <View
            style={[
              S.loadingCard,
              {
                backgroundColor: colors.backgroundElevated,
                borderColor: colors.borderStrong,
              },
            ]}
            accessible
            accessibilityRole="progressbar"
            accessibilityState={{ busy: true }}
            accessibilityLabel={t("Applying language…")}
          >
            <CrossBeamActivity size={Platform.isTV ? 78 : 64} />
            <Message
              style={[S.loadingText, { color: colors.textPrimary }]}
              message="Applying language…"
            />
          </View>
        </View>
      </Modal>
      <Modal
        visible={open && !saving}
        transparent
        animationType="fade"
        onRequestClose={close}
        statusBarTranslucent
      >
        <View style={S.loadingOverlay} accessibilityViewIsModal>
          <View
            style={[
              S.dropdown,
              layoutDirection(rtl),
              {
                backgroundColor: colors.backgroundElevated,
                borderColor: colors.borderStrong,
              },
            ]}
          >
            <View style={S.pickerHeader}>
              <Message
                style={[S.title, { flex: 1, color: colors.textPrimary }]}
                message="Language"
              />
              <FocusablePressable
                accessibilityLabel={t("Cancel")}
                onPress={close}
                style={S.clear}
              >
                <X size={22} color={colors.textSecondary} />
              </FocusablePressable>
            </View>
            <View style={[S.search, { borderColor: colors.borderStrong }]}>
              <Search size={20} color={colors.textMuted} />
              <TextInput
                accessibilityLabel={t("Search languages")}
                placeholder={t("Search languages")}
                placeholderTextColor={colors.textMuted}
                value={query}
                editable={!saving}
                onChangeText={setQuery}
                autoFocus={false}
                autoCorrect={false}
                autoCapitalize="none"
                style={[
                  S.input,
                  {
                    color: colors.textPrimary,
                    textAlign: rtl ? "right" : "left",
                  },
                ]}
              />
              {!!query && (
                <FocusablePressable
                  accessibilityLabel={t("Clear search")}
                  disabled={saving}
                  onPress={() => setQuery("")}
                  style={S.clear}
                >
                  <X size={20} color={colors.textSecondary} />
                </FocusablePressable>
              )}
            </View>
            <FlatList
              data={matches}
              keyExtractor={(item) => item.id}
              initialNumToRender={8}
              maxToRenderPerBatch={8}
              windowSize={5}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              scrollEnabled={!saving}
              overScrollMode="never"
              bounces={false}
              onTouchStart={() => onListTouchChange?.(true)}
              onTouchEnd={() => onListTouchChange?.(false)}
              onTouchCancel={() => onListTouchChange?.(false)}
              onScrollBeginDrag={() => onListTouchChange?.(true)}
              onScrollEndDrag={() => onListTouchChange?.(false)}
              style={S.results}
              renderItem={({ item }) => (
                <FocusablePressable
                  key={item.id}
                  accessibilityRole="radio"
                  accessibilityState={{
                    checked: preference === item.id,
                    disabled: saving,
                  }}
                  disabled={saving}
                  onPress={() => void applyLanguage(item.id)}
                  style={[
                    S.option,
                    {
                      backgroundColor:
                        preference === item.id
                          ? colors.accentHighlight
                          : colors.backgroundElevated,
                    },
                  ]}
                >
                  <View style={S.copy}>
                    <Text style={[S.title, { color: colors.textPrimary }]}>
                      {item.id === "system" ? t("System language") : item.name}
                    </Text>
                    {item.id !== "system" && item.name !== item.englishName && (
                      <Text
                        style={[S.subtitle, { color: colors.textSecondary }]}
                      >
                        {item.englishName}
                      </Text>
                    )}
                  </View>
                  {preference === item.id && (
                    <Check size={22} color={colors.accentLight} />
                  )}
                </FocusablePressable>
              )}
              ListEmptyComponent={
                <Text style={[S.empty, { color: colors.textSecondary }]}>
                  {t("No languages found")}
                </Text>
              }
            />
            {matches.some((item) => isPreview(item.id)) && (
              <Text style={[S.notice, { color: colors.textMuted }]}>
                {t("Partial translation · English fallback")}
              </Text>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const S = StyleSheet.create({
  root: { gap: 8 },
  loadingOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.58)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    direction: "ltr",
  },
  loadingCard: {
    width: "100%",
    maxWidth: Platform.isTV ? 400 : 280,
    borderRadius: 24,
    borderWidth: 1,
    padding: 28,
    alignItems: "center",
    gap: 16,
  },
  loadingText: {
    textAlign: "center",
    fontSize: Platform.isTV ? 23 : 17,
    lineHeight: Platform.isTV ? 32 : 26,
    fontWeight: "700",
  },
  trigger: {
    minHeight: Platform.isTV ? 72 : 60,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontSize: Platform.isTV ? 20 : 16, fontWeight: "700" },
  subtitle: {
    fontSize: Platform.isTV ? 17 : 14,
    lineHeight: Platform.isTV ? 27 : 23,
  },
  pickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  dropdown: {
    width: "100%",
    maxWidth: 480,
    borderWidth: 1,
    borderRadius: 16,
    padding: 8,
    gap: 8,
  },
  search: {
    minHeight: Platform.isTV ? 58 : 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: Platform.isTV ? 20 : 16,
    paddingVertical: 8,
  },
  clear: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  results: { maxHeight: Platform.isTV ? 300 : 320 },
  notice: {
    fontSize: Platform.isTV ? 15 : 12,
    paddingHorizontal: 8,
    paddingBottom: 4,
    textAlign: "center",
  },
  option: {
    minHeight: Platform.isTV ? 64 : 52,
    padding: 12,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  empty: { padding: 16, textAlign: "center" },
});
