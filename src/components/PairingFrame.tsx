import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Defs, G, LinearGradient, Path, Stop } from "react-native-svg";
import { useMotion } from "@/theme/motion";

type Props = React.PropsWithChildren<{
  size: number;
  scanner?: boolean;
  scanning?: boolean;
  hidden?: boolean;
}>;

export function PairingFrame({
  size,
  children,
  scanner = false,
  scanning = false,
  hidden = false,
}: Props) {
  const { reduceMotion, resolved } = useMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  const sweep = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    pulse.setValue(0);
    sweep.setValue(0);
    if (!resolved || reduceMotion || hidden) return;
    const breathe = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    );
    // Only the camera overlay sweeps. A displayed QR stays completely static.
    const scan =
      scanner && scanning
        ? Animated.loop(
            Animated.sequence([
              Animated.timing(sweep, {
                toValue: 1,
                duration: 2200,
                easing: Easing.inOut(Easing.sin),
                useNativeDriver: true,
                isInteraction: false,
              }),
              Animated.timing(sweep, {
                toValue: 0,
                duration: 2200,
                easing: Easing.inOut(Easing.sin),
                useNativeDriver: true,
                isInteraction: false,
              }),
            ]),
          )
        : null;
    breathe.start();
    scan?.start();
    return () => {
      breathe.stop();
      scan?.stop();
    };
  }, [pulse, sweep, scanner, scanning, hidden, resolved, reduceMotion]);

  return (
    <View
      pointerEvents="none"
      style={[styles.frame, { width: size, height: size }]}
    >
      {!scanner && <View style={styles.shell} />}
      <Animated.View
        style={[
          styles.halo,
          {
            opacity: hidden
              ? 0.12
              : pulse.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.24, 0.64],
                }),
          },
        ]}
      />
      {children}
      {scanner && scanning && resolved && !reduceMotion && (
        <View style={styles.scanClip}>
          <Animated.View
            style={[
              styles.beam,
              {
                opacity: sweep.interpolate({
                  inputRange: [0, 0.1, 0.9, 1],
                  outputRange: [0, 0.85, 0.85, 0],
                }),
                transform: [
                  {
                    translateY: sweep.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, Math.max(0, size - 40)],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.beamCore} />
          </Animated.View>
        </View>
      )}
      <Svg
        pointerEvents="none"
        width={size}
        height={size}
        viewBox="0 0 100 100"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <LinearGradient id="crystalEdge" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={hidden ? "#486B80" : "#C4F6FF"} />
            <Stop offset="50%" stopColor={hidden ? "#365366" : "#27BEFF"} />
            <Stop offset="100%" stopColor="#2451D5" />
          </LinearGradient>
        </Defs>
        {[0, 90, 180, 270].map((angle) => (
          <G key={angle} rotation={angle} originX={50} originY={50}>
            <Path
              d="M1.2 18 V6 L6 1.2 H18"
              stroke="#168AFF"
              strokeWidth="2.5"
              strokeOpacity={hidden ? 0.05 : 0.15}
              fill="none"
              strokeLinejoin="round"
            />
            <Path
              d="M1.2 18 V6 L6 1.2 H18"
              stroke="url(#crystalEdge)"
              strokeWidth="1.2"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <Path
              d="M2.2 12 V6.5 L6.5 2.2 H12"
              stroke="#DDF9FF"
              strokeWidth="0.25"
              strokeOpacity={hidden ? 0.15 : 0.85}
              fill="none"
            />
          </G>
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  shell: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#091522",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#19394F",
  },
  halo: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 16,
    borderColor: "#1B9BE3",
    borderWidth: 2,
  },
  scanClip: {
    ...StyleSheet.absoluteFillObject,
    margin: 10,
    overflow: "hidden",
  },
  beam: { height: 20, justifyContent: "center", backgroundColor: "#43CFFF12" },
  beamCore: { height: 1.5, backgroundColor: "#9DEEFF" },
});
