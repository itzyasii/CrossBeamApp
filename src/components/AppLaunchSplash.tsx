import { Asset } from "expo-asset";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import {
  CROSSBEAM_LAUNCH_SWEEP_MS,
  CrossBeamActivity,
  crossBeamActivityMark,
} from "@/components/CrossBeamActivity";
import { easeOut, MOTION, useMotion } from "@/theme/motion";
import splashWordmark from "../../assets/splash/splash-wordmark.png";

interface Props {
  shouldStart: boolean;
  onReady: () => void;
  onFinish: () => void;
}

export const AppLaunchSplash = ({ shouldStart, onReady, onFinish }: Props) => {
  const { width, height } = useWindowDimensions();
  const { reduceMotion, resolved } = useMotion();
  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const [hasLayout, setHasLayout] = useState(false);
  const readyNotified = useRef(false);
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let mounted = true;
    void Promise.all(
      [crossBeamActivityMark, splashWordmark].map((source) =>
        Asset.fromModule(source as number).downloadAsync(),
      ),
    )
      .catch((error) => {
        // Module-backed images remain available if the cache could not be primed.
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
    if (
      (!assetsLoaded && !(resolved && reduceMotion)) ||
      !hasLayout ||
      readyNotified.current
    )
      return;
    readyNotified.current = true;
    onReady();
  }, [assetsLoaded, hasLayout, onReady, reduceMotion, resolved]);

  useEffect(() => {
    if (!shouldStart || !resolved) return;
    if (reduceMotion) {
      onFinish();
      return;
    }

    const fade = Animated.timing(opacity, {
      toValue: 0,
      delay: CROSSBEAM_LAUNCH_SWEEP_MS,
      duration: MOTION.reveal,
      easing: easeOut,
      isInteraction: false,
      useNativeDriver: true,
    });
    fade.start(({ finished }) => {
      if (finished) onFinish();
    });
    return () => fade.stop();
  }, [onFinish, opacity, reduceMotion, resolved, shouldStart]);

  const markSize = Math.min(width * 0.53, height * 0.36, 240);
  const wordmarkWidth = markSize * 1.15;

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="auto"
      onLayout={() => setHasLayout(true)}
      style={[styles.overlay, { opacity }]}
    >
      <View style={styles.brand}>
        <CrossBeamActivity
          size={markSize}
          active={shouldStart}
          repeat={false}
        />
        <View
          style={[
            styles.wordmark,
            { width: wordmarkWidth, height: wordmarkWidth * 0.22 },
          ]}
        >
          <Image
            source={splashWordmark}
            resizeMode="contain"
            style={{
              width: wordmarkWidth,
              height: wordmarkWidth * (2 / 3),
              transform: [{ translateY: -wordmarkWidth * 0.22 }],
            }}
          />
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10000,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0A0A0F",
  },
  brand: { alignItems: "center" },
  wordmark: { position: "absolute", top: "96%", overflow: "hidden" },
});
