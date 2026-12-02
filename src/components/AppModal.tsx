import React from "react";
import { Modal, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { BlurView } from "expo-blur";
import { Info, X } from "lucide-react-native";
import { useTheme } from "@/hooks/useTheme";
import { FocusablePressable } from "@/components/FocusablePressable";
import { MotionView } from "@/components/MotionView";
import { useMotion } from "@/theme/motion";

type Props = {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon: typeof Info;
  children: React.ReactNode;
  footer?: React.ReactNode;
  contentKey?: string;
  preferCloseFocus?: boolean;
};

/** Shared presentation for informational and form dialogs. */
export function AppModal({
  visible, onClose, title, subtitle, icon: Icon, children, footer,
  contentKey, preferCloseFocus = true,
}: Props) {
  const { colors } = useTheme();
  const { reduceMotion } = useMotion();

  return (
    <Modal visible={visible} transparent
      animationType={reduceMotion ? "none" : "fade"}
      onRequestClose={onClose}>
      <View style={S.scrim}>
        <BlurView intensity={80} tint="dark" style={S.overlay}>
          {visible && (
            <MotionView accessibilityViewIsModal
              style={[S.card, Platform.isTV && S.tvCard, {
                backgroundColor: colors.backgroundElevated,
                borderColor: colors.borderStrong,
              }]}>
              <View style={S.header}>
                <Icon size={24} color={colors.accent} />
                <View style={S.headerText}>
                  <Text accessibilityRole="header" style={[S.title, { color: colors.textPrimary }]}>{title}</Text>
                  {subtitle != null && <Text style={[S.subtitle, { color: colors.textMuted }]}>{subtitle}</Text>}
                </View>
                <FocusablePressable
                  accessibilityLabel={`Close ${title}`}
                  hasTVPreferredFocus={Platform.isTV && preferCloseFocus}
                  onPress={onClose}
                  style={S.close}
                  focusedStyle={{ borderColor: colors.accentLight, backgroundColor: colors.accentHighlight }}>
                  <X size={24} color={colors.textSecondary} />
                </FocusablePressable>
              </View>
              <ScrollView key={contentKey} style={S.scroll}
                contentContainerStyle={S.content}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator>
                {children}
              </ScrollView>
              {footer != null && <View style={S.footer}>{footer}</View>}
            </MotionView>
          )}
        </BlurView>
      </View>
    </Modal>
  );
}

const S = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  overlay: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  card: { width: "100%", maxWidth: 720, maxHeight: "88%", borderRadius: 24,
    borderWidth: 1, padding: 24, gap: 20 },
  tvCard: { maxWidth: 980, maxHeight: "82%", padding: 32 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  headerText: { flex: 1, minWidth: 0, gap: 4 },
  title: { fontSize: 20, fontWeight: "900", letterSpacing: 0.5 },
  subtitle: { fontSize: 11, fontWeight: "700", letterSpacing: 0.5 },
  close: { width: 44, height: 44, borderRadius: 12, borderWidth: 2,
    borderColor: "transparent", alignItems: "center", justifyContent: "center" },
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { paddingBottom: 8, gap: 22 },
  footer: { flexShrink: 0 },
});
