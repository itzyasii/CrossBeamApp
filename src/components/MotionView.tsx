import React from "react";
import type { ViewProps } from "react-native";
import Animated, {
  FadeInDown,
  FadeOut,
  ReduceMotion,
} from "react-native-reanimated";
import { MOTION, useMotion } from "@/theme/motion";

const reveal = FadeInDown.duration(MOTION.reveal)
  .withInitialValues({ opacity: 0, transform: [{ translateY: 5 }] })
  .reduceMotion(ReduceMotion.System);
const dismiss = FadeOut.duration(MOTION.fade).reduceMotion(ReduceMotion.System);

type Props = ViewProps & {
  animate?: boolean;
  animateExit?: boolean;
};

export function MotionView({
  animate = true,
  animateExit = false,
  ...props
}: Props) {
  const { reduceMotion } = useMotion();
  return (
    <Animated.View
      {...props}
      entering={!reduceMotion && animate ? reveal : undefined}
      exiting={!reduceMotion && animateExit ? dismiss : undefined}
    />
  );
}
