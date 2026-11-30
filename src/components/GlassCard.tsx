import React from "react";
import { View, ViewProps, StyleSheet, Platform } from "react-native";
import { BlurView } from "expo-blur";
import { useTheme } from "@/hooks/useTheme";
import { RADIUS, SPACING } from "@/theme/colors";
import { MotionView } from "@/components/MotionView";

interface GlassCardProps extends ViewProps {
  padding?: number;
  animate?: boolean;
  accentBorder?: boolean;
  borderWidth?: number;
}

export const GlassCard = (props: GlassCardProps) =>
  Platform.isTV ? <TvCard {...props} /> : <AnimatedGlassCard {...props} />;

const TvCard = ({
  children,
  style,
  padding = SPACING.lg,
  animate: _animate,
  accentBorder = false,
  borderWidth = StyleSheet.hairlineWidth,
  ...props
}: GlassCardProps) => {
  const { colors } = useTheme();
  return (
    <View
      {...props}
      style={[
        styles.shell,
        {
          borderColor: accentBorder ? colors.borderAccent : colors.border,
          borderWidth: accentBorder ? 1 : borderWidth,
          backgroundColor: colors.surface,
        },
        style,
      ]}
    >
      <View style={[styles.inner, { padding }]}>{children}</View>
    </View>
  );
};

const AnimatedGlassCard = ({
  style,
  children,
  padding = SPACING.lg,
  animate = false,
  accentBorder = false,
  borderWidth = StyleSheet.hairlineWidth,
  ...props
}: GlassCardProps) => {
  const { isDark, glass, colors } = useTheme();
  return (
    <MotionView
      animate={animate}
      style={[
        styles.shell,
        {
          borderColor: accentBorder ? colors.borderAccent : colors.border,
          borderWidth: accentBorder ? 1 : borderWidth,
          backgroundColor: isDark
            ? "rgba(255,255,255,0.01)"
            : "rgba(0,0,0,0.01)",
        },
        style,
      ]}
      {...props}
    >
      <BlurView
        intensity={isDark ? glass.blurIntensity : glass.blurIntensityLight}
        tint={isDark ? "dark" : "light"}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.inner, { padding }]}>{children}</View>
    </MotionView>
  );
};

const styles = StyleSheet.create({
  shell: {
    borderRadius: RADIUS.lg,
    overflow: "hidden",
  },
  inner: {
    borderRadius: RADIUS.lg,
  },
});
