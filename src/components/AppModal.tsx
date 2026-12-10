import { layoutDirection } from "@/i18n/rtl";
import { useLanguage } from "@/i18n/useLanguage";
import { Message } from "@/i18n/Message";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import { Info, X } from "lucide-react-native";
import { useTheme } from "@/hooks/useTheme";
import { FocusablePressable } from "@/components/FocusablePressable";
import { easeIn, easeOut, MOTION, useMotion } from "@/theme/motion";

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
  inline?: boolean;
};

/** Shared presentation for informational and form dialogs. */
export function AppModal({
  visible,
  onClose,
  title,
  subtitle,
  icon: Icon,
  children,
  footer,
  contentKey,
  preferCloseFocus = true,
  inline = false,
}: Props) {
  const { colors } = useTheme();
  const { t, rtl } = useLanguage();
  const { reduceMotion } = useMotion();

  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (inline) return;
    if (visible) setMounted(true);
    if (reduceMotion) {
      progress.setValue(visible ? 1 : 0);
      if (!visible) setMounted(false);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? MOTION.modalIn : MOTION.modalOut,
      easing: visible ? easeOut : easeIn,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
    return () => animation.stop();
  }, [visible, reduceMotion, progress, inline]);

  if (inline) {
    if (!visible) return null;
    return (
      <View style={[S.inline, layoutDirection(rtl)]}>
        <View style={S.header}>
          <Icon size={30} color={colors.accentLight} />
          <View style={S.headerText}>
            <Message
              accessibilityRole="header"
              style={[S.title, { color: colors.textPrimary }]}
              message={title}
            />
            {subtitle != null && (
              <Text style={[S.subtitle, { color: colors.textSecondary }]}>
                {subtitle}
              </Text>
            )}
          </View>
        </View>
        <ScrollView
          key={contentKey}
          style={{ flex: 1 }}
          contentContainerStyle={S.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
        >
          {children}
        </ScrollView>
        {footer != null && <View style={S.footer}>{footer}</View>}
      </View>
    );
  }

  return (
    <Modal
      visible={mounted || visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <Animated.View
        style={[S.scrim, layoutDirection(rtl), { opacity: progress }]}
        pointerEvents={visible ? "auto" : "none"}
      >
        <BlurView intensity={80} tint="dark" style={S.overlay}>
          {(mounted || visible) && (
            <Animated.View
              accessibilityViewIsModal
              style={[
                S.card,
                Platform.isTV && S.tvCard,
                {
                  backgroundColor: colors.backgroundElevated,
                  borderColor: colors.borderStrong,
                  transform: [
                    {
                      translateY: progress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [12, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              <View style={S.header}>
                <Icon size={24} color={colors.accent} />
                <View style={S.headerText}>
                  <Message
                    accessibilityRole="header"
                    style={[S.title, { color: colors.textPrimary }]}
                    message={title}
                  />
                  {subtitle != null && (
                    <Text style={[S.subtitle, { color: colors.textMuted }]}>
                      {subtitle}
                    </Text>
                  )}
                </View>
                <FocusablePressable
                  accessibilityLabel={t("Close {title}", { title: t(title) })}
                  hasTVPreferredFocus={Platform.isTV && preferCloseFocus}
                  onPress={onClose}
                  style={S.close}
                  focusedStyle={{
                    borderColor: colors.accentLight,
                    backgroundColor: colors.accentHighlight,
                  }}
                >
                  <X size={24} color={colors.textSecondary} />
                </FocusablePressable>
              </View>
              <ScrollView
                key={contentKey}
                style={S.scroll}
                contentContainerStyle={S.content}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator
              >
                {children}
              </ScrollView>
              {footer != null && <View style={S.footer}>{footer}</View>}
            </Animated.View>
          )}
        </BlurView>
      </Animated.View>
    </Modal>
  );
}

import { tvSize } from "@/theme/tv";

const S = StyleSheet.create({
  inline: {
    flex: 1,
    minHeight: 0,
    gap: 16,
    paddingHorizontal: 8,
    paddingBottom: 12,
  },
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 720,
    maxHeight: "88%",
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    gap: 20,
  },
  tvCard: { maxWidth: 980, maxHeight: "82%", padding: 32 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  headerText: { flex: 1, minWidth: 0, gap: 4 },
  title: { fontSize: tvSize(20, 28), fontWeight: "900", letterSpacing: 0.5 },
  subtitle: { fontSize: tvSize(11, 17), fontWeight: "700", letterSpacing: 0.5 },
  close: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { paddingBottom: 8, gap: 22 },
  footer: { flexShrink: 0 },
});
