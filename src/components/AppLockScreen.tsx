import { layoutDirection } from "@/i18n/rtl";
import React from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { Fingerprint, ShieldCheck } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { CrossBeamLogo, CrossBeamWordmark } from "@/components/CrossBeamLogo";
import { CrossBeamActivity } from "@/components/CrossBeamActivity";
import { FocusablePressable } from "@/components/FocusablePressable";
import { Message } from "@/i18n/Message";
import { useLanguage } from "@/i18n/useLanguage";
import { useTheme } from "@/hooks/useTheme";

export function AppLockScreen({
  busy,
  onUnlock,
}: {
  busy: boolean;
  onUnlock: () => void;
}) {
  const { colors } = useTheme();
  const { t, rtl } = useLanguage();
  return (
    <SafeAreaView
      style={[
        S.screen,
        layoutDirection(rtl),
        { backgroundColor: colors.background },
      ]}
    >
      <LinearGradient
        colors={[colors.background, colors.accentHighlight, colors.background]}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        contentContainerStyle={S.content}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        <View style={S.brand}>
          <CrossBeamLogo size={Platform.isTV ? 116 : 96} animate={false} />
          <CrossBeamWordmark width={Platform.isTV ? 240 : 190} />
        </View>
        <View
          style={[
            S.card,
            {
              backgroundColor: colors.backgroundElevated,
              borderColor: colors.borderStrong,
            },
          ]}
        >
          <View
            style={[
              S.icon,
              {
                backgroundColor: colors.accentHighlight,
                borderColor: colors.borderStrong,
              },
            ]}
          >
            {busy ? (
              <CrossBeamActivity size={44} />
            ) : (
              <Fingerprint
                size={38}
                color={colors.accentLight}
                strokeWidth={1.8}
              />
            )}
          </View>
          <Message
            accessibilityRole="header"
            message="CrossBeam is locked"
            style={[S.title, { color: colors.textPrimary }]}
          />
          <Message
            message="Use your device screen lock to continue."
            style={[S.description, { color: colors.textSecondary }]}
          />
          <FocusablePressable
            accessibilityRole="button"
            accessibilityLabel={t("Unlock CrossBeam")}
            accessibilityState={{ busy, disabled: busy }}
            hasTVPreferredFocus={Platform.isTV}
            disabled={busy}
            onPress={onUnlock}
            style={[
              S.button,
              { backgroundColor: colors.accent, opacity: busy ? 0.65 : 1 },
            ]}
          >
            <Message
              message={busy ? "Authenticating…" : "Unlock CrossBeam"}
              style={S.buttonText}
            />
          </FocusablePressable>
          <View style={S.privacy}>
            <ShieldCheck size={16} color={colors.success} />
            <Message
              message="Authentication is handled by your device."
              style={[S.privacyText, { color: colors.textMuted }]}
            />
          </View>
        </View>
        <Message
          message="Your devices. Your network. Your files."
          style={[S.footer, { color: colors.textMuted }]}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const S = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 28,
  },
  brand: { alignItems: "center", gap: 12 },
  card: {
    width: "100%",
    maxWidth: Platform.isTV ? 540 : 420,
    borderWidth: 1,
    borderRadius: 28,
    padding: 26,
    gap: 16,
    alignItems: "center",
  },
  icon: {
    width: 76,
    height: 76,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: Platform.isTV ? 30 : 25,
    fontWeight: "900",
    textAlign: "center",
  },
  description: {
    fontSize: Platform.isTV ? 19 : 15,
    lineHeight: Platform.isTV ? 27 : 22,
    textAlign: "center",
  },
  button: {
    width: "100%",
    minHeight: Platform.isTV ? 64 : 54,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: Platform.isTV ? 20 : 17,
    fontWeight: "800",
    textAlign: "center",
  },
  privacy: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  privacyText: { flexShrink: 1, fontSize: 12, textAlign: "center" },
  footer: { fontSize: 12, fontWeight: "600", textAlign: "center" },
});
