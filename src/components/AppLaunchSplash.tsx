import { Asset } from "expo-asset";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { easeOut, MOTION, useMotion } from "@/theme/motion";
import splashGlow from "../../assets/splash/splash-glow.png";
import splashMark from "../../assets/splash/splash-mark.png";
import splashParticles from "../../assets/splash/splash-particles.png";
import splashWordmark from "../../assets/splash/splash-wordmark.png";

interface Props {
  shouldStart: boolean;
  onReady: () => void;
  onFinish: () => void;
}

const BACKGROUND = "#0A0A0F";
const SPLASH_ASSETS = [splashGlow, splashMark, splashParticles, splashWordmark];

export const AppLaunchSplash = ({ shouldStart, onReady, onFinish }: Props) => {
  const { width, height } = useWindowDimensions();
  const { reduceMotion, resolved } = useMotion();
  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const [hasLayout, setHasLayout] = useState(false);
  const readyNotified = useRef(false);
  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const markOpacity = useRef(new Animated.Value(0)).current;
  const markScale = useRef(new Animated.Value(0.94)).current;
  const glowOpacity = useRef(new Animated.Value(0)).current;
  const glowScale = useRef(new Animated.Value(0.9)).current;
  const particlesOpacity = useRef(new Animated.Value(0)).current;
  const particlesProgress = useRef(new Animated.Value(0)).current;
  const wordmarkOpacity = useRef(new Animated.Value(0)).current;
  const wordmarkOffset = useRef(new Animated.Value(6)).current;
  const finished = useRef(false);

  useEffect(() => {
    let mounted = true;

    void Promise.all(
      SPLASH_ASSETS.map((source) =>
        Asset.fromModule(source as number).downloadAsync(),
      ),
    )
      .catch((error) => {
        // The bundled images can still render from their module references. Do
        // not leave the native splash stuck if an individual cache load fails.
        console.warn("[Splash] Unable to preload launch assets:", error);
      })
      .finally(() => {
        if (mounted) setAssetsLoaded(true);
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if ((!assetsLoaded && !(resolved && reduceMotion)) || !hasLayout || readyNotified.current) return;
    readyNotified.current = true;
    onReady();
  }, [assetsLoaded, hasLayout, onReady, reduceMotion, resolved]);

  useEffect(() => {
    if (!shouldStart || !resolved) return;

    const finish = () => {
      if (finished.current) return;
      finished.current = true;
      onFinish();
    };

    if (reduceMotion) {
      finish();
      return;
    }

    const timing = (value: Animated.Value, toValue: number, duration: number, delay = 0) =>
      Animated.timing(value, { toValue, duration, delay, easing: easeOut, useNativeDriver: true });

    const animation = Animated.sequence([
      Animated.parallel([
        timing(markOpacity, 1, 240),
        timing(markScale, 1, 400),
        timing(glowOpacity, 0.65, 480),
        timing(glowScale, 1.03, 520),
        timing(particlesOpacity, 0.65, 380, 100),
        timing(particlesProgress, 1, 580),
        timing(wordmarkOpacity, 1, 260, 150),
        timing(wordmarkOffset, 0, 300, 150),
      ]),
      timing(overlayOpacity, 0, MOTION.reveal),
    ]);
    animation.start(({ finished: didFinish }) => { if (didFinish) finish(); });
    return () => animation.stop();
  }, [
    glowOpacity,
    glowScale,
    markOpacity,
    markScale,
    onFinish,
    overlayOpacity,
    particlesOpacity,
    particlesProgress,
    reduceMotion,
    resolved,
    shouldStart,
    wordmarkOffset,
    wordmarkOpacity,
  ]);

  const markSize = Math.min(
    width * (Platform.isTV ? 0.3 : 0.58),
    height * 0.38,
    Platform.isTV ? 380 : 300,
  );
  const wordmarkWidth = Math.min(width * 0.74, Platform.isTV ? 460 : 360);
  const particleRotation = particlesProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ["-4deg", "7deg"],
  });
  const particleShift = particlesProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [10, -10],
  });

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="auto"
      onLayout={() => setHasLayout(true)}
      style={[S.overlay, { opacity: overlayOpacity }]}
    >
      <View style={S.brand}>
        <View style={{ width: markSize, height: markSize }}>
          <Animated.Image
            source={splashGlow}
            resizeMode="contain"
            style={[
              S.layer,
              {
                opacity: glowOpacity,
                transform: [{ scale: glowScale }],
              },
            ]}
          />
          <Animated.Image
            source={splashParticles}
            resizeMode="contain"
            style={[
              S.layer,
              {
                opacity: particlesOpacity,
                transform: [
                  { rotate: particleRotation },
                  { translateY: particleShift },
                  { scale: 1.16 },
                ],
              },
            ]}
          />
          <Animated.Image
            source={splashMark}
            resizeMode="contain"
            style={[
              S.layer,
              {
                opacity: markOpacity,
                transform: [{ scale: markScale }],
              },
            ]}
          />
        </View>

        <Animated.View
          style={{
            width: wordmarkWidth,
            height: wordmarkWidth * 0.22,
            marginTop: -markSize * 0.02,
            opacity: wordmarkOpacity,
            overflow: "hidden",
            transform: [{ translateY: wordmarkOffset }],
          }}
        >
          <Animated.Image
            source={splashWordmark}
            resizeMode="contain"
            style={{
              width: wordmarkWidth,
              height: wordmarkWidth * (2 / 3),
              transform: [{ translateY: -wordmarkWidth * 0.22 }],
            }}
          />
        </Animated.View>
      </View>
    </Animated.View>
  );
};

const S = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10000,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: BACKGROUND,
  },
  brand: {
    alignItems: "center",
    justifyContent: "center",
  },
  layer: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
});
