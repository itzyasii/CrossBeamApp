import React, { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, Image, StyleSheet, View } from "react-native";
import { useMotion } from "@/theme/motion";
import type { TransferJob } from "@/types/domain";
import mark from "../../assets/splash/splash-mark.png";

export const crossBeamActivityMark = mark;
export const CROSSBEAM_LAUNCH_SWEEP_MS = 620;

const center = [0.5, 0.485] as const;
const beamTips = [
  [0.135, 0.134],
  [0.865, 0.134],
  [0.135, 0.865],
  [0.865, 0.865],
] as const;

type Props = {
  size?: number;
  mode?: "waiting" | "sending" | "receiving";
  active?: boolean;
  repeat?: boolean;
};

export function CrossBeamActivity({
  size = 32,
  mode = "waiting",
  active = true,
  repeat = true,
}: Props) {
  const { reduceMotion, resolved } = useMotion();
  const clock = useRef(new Animated.Value(0)).current;
  const animate = active && resolved && !reduceMotion;

  useEffect(() => {
    clock.setValue(0);
    if (!animate) return;

    const sweep = Animated.timing(clock, {
      toValue: 1,
      duration: repeat ? 1800 : CROSSBEAM_LAUNCH_SWEEP_MS,
      easing: Easing.linear,
      isInteraction: false,
      useNativeDriver: true,
    });
    const animation = repeat ? Animated.loop(sweep) : sweep;
    animation.start();
    return () => animation.stop();
  }, [animate, clock, mode, repeat]);

  const { beamOpacity, coreOpacity, trajectories } = useMemo(() => {
    const outward = mode === "sending";
    return {
      beamOpacity: clock.interpolate({
        inputRange: [0, 0.12, 0.54, 0.72, 1],
        outputRange: [0, 0.9, 0.9, 0, 0],
      }),
      coreOpacity: clock.interpolate({
        inputRange: [0, 0.12, 0.42, 0.56, 0.76, 1],
        outputRange: outward ? [0, 0.85, 0.16, 0, 0, 0] : [0, 0, 0, 0.85, 0, 0],
      }),
      trajectories: beamTips.map((tip) => {
        const [start, end] = outward ? [center, tip] : [tip, center];
        const position = (axis: 0 | 1) =>
          clock.interpolate({
            inputRange: [0, 0.66, 1],
            outputRange: [
              start[axis] * size,
              end[axis] * size,
              end[axis] * size,
            ],
          });
        return {
          translateX: position(0),
          translateY: position(1),
          rotate: `${Math.atan2(end[1] - start[1], end[0] - start[0])}rad`,
        };
      }),
    };
  }, [clock, mode, size]);
  const trailWidth = Math.max(3, size * 0.093);
  const trailHeight = Math.max(1, size * 0.015);
  const coreSize = Math.max(3, size * 0.076);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    >
      <Image source={mark} resizeMode="contain" style={styles.mark} />
      {animate &&
        trajectories.map(({ translateX, translateY, rotate }, index) => (
          <Animated.View
            key={index}
            style={[
              styles.trail,
              {
                width: trailWidth,
                height: trailHeight * 3,
                left: -trailWidth / 2,
                top: -trailHeight * 1.5,
                opacity: beamOpacity,
                transform: [{ translateX }, { translateY }, { rotate }],
              },
            ]}
          >
            <View style={[styles.trace, { height: trailHeight }]} />
          </Animated.View>
        ))}
      {animate && (
        <Animated.View
          style={[
            styles.core,
            {
              width: coreSize,
              height: coreSize,
              left: center[0] * size - coreSize / 2,
              top: center[1] * size - coreSize / 2,
              opacity: coreOpacity,
            },
          ]}
        >
          <View style={styles.coreLight} />
        </Animated.View>
      )}
    </View>
  );
}

export function TransferActivity({
  job,
  size,
}: {
  job: TransferJob;
  size?: number;
}) {
  const movingFiles =
    job.status === "in-progress" &&
    !job.phase &&
    (!job.totalBytes || (job.bytesTransferred ?? 0) < job.totalBytes);
  const mode = movingFiles
    ? job.toDeviceName === "This Device"
      ? "receiving"
      : "sending"
    : "waiting";
  return (
    <CrossBeamActivity
      size={size}
      mode={mode}
      active={job.status !== "paused"}
    />
  );
}

const styles = StyleSheet.create({
  mark: { width: "100%", height: "100%" },
  trail: {
    position: "absolute",
    justifyContent: "center",
    alignItems: "flex-end",
    borderRadius: 100,
    backgroundColor: "#68E8FF52",
  },
  trace: { width: "68%", borderRadius: 100, backgroundColor: "#DCFCFF" },
  core: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 100,
    backgroundColor: "#68E8FF80",
  },
  coreLight: {
    width: "37%",
    height: "37%",
    borderRadius: 100,
    backgroundColor: "#E8FFFF",
  },
});
