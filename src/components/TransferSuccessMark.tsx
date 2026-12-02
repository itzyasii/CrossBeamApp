import React from "react";
import Animated, { ZoomIn, ReduceMotion } from "react-native-reanimated";
import { Check } from "lucide-react-native";
import { useTheme } from "@/hooks/useTheme";
import { MOTION, useMotion } from "@/theme/motion";

export function TransferSuccessMark({
  size = 23,
  animate = false,
}: {
  size?: number;
  animate?: boolean;
}) {
  const { colors } = useTheme();
  const { reduceMotion } = useMotion();
  return (
    <Animated.View
      entering={
        animate && !reduceMotion
          ? ZoomIn.duration(MOTION.layout).reduceMotion(ReduceMotion.System)
          : undefined
      }
    >
      <Check size={size} color={colors.success} strokeWidth={2.8} />
    </Animated.View>
  );
}
