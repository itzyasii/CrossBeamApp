import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useMotion } from "@/theme/motion";
import { useTheme } from "@/hooks/useTheme";
import { getLaunchLayout } from "@/utils/launchLayout";
import portrait from "../../assets/splash/launch-mobile.webp";
import landscape from "../../assets/splash/launch-tv.webp";
import nativeMark from "../../assets/AppIcon.png";

interface Props {
  shouldStart: boolean;
  onReady: () => void;
  onFinish: () => void;
}

export const AppLaunchSplash = ({ shouldStart, onReady, onFinish }: Props) => {
  const window = useWindowDimensions();
  const { colors } = useTheme();
  const { reduceMotion, resolved } = useMotion();
  const [layout, setLayout] = useState({ width: 0, height: 0 });
  const [painted, setPainted] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const notified = useRef(false);
  const finished = useRef(false);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const opacity = useRef(new Animated.Value(1)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  const beam = useRef(new Animated.Value(0)).current;
  const width = layout.width || window.width;
  const height = layout.height || window.height;
  const wide = Platform.isTV || width > height;
  const source = wide ? landscape : portrait;
  const { useArtwork } = getLaunchLayout(width, height, wide ? 16 / 9 : 9 / 16);
  const showArtwork = useArtwork && !imageFailed;
  const markSize = Math.min(width * 0.38, height * 0.32, 180);

  // Keep native handoff bounded even if decoding fails.
  useEffect(() => {
    const timer = setTimeout(() => setPainted(true), 650);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (
      !layout.width ||
      !layout.height ||
      (showArtwork && !painted) ||
      notified.current
    )
      return;
    notified.current = true;
    onReady();
  }, [layout.width, layout.height, showArtwork, painted, onReady]);

  useEffect(() => {
    if (!shouldStart) return;
    const finish = () => {
      if (finished.current) return;
      finished.current = true;
      finishRef.current();
    };
    const deadline = setTimeout(finish, 1900);
    if (!resolved) return () => clearTimeout(deadline);
    if (reduceMotion) {
      finish();
      return () => clearTimeout(deadline);
    }
    const ease = Easing.out(Easing.cubic);
    const animation = Animated.sequence([
      Animated.parallel([
        Animated.timing(reveal, {
          toValue: 1,
          duration: 280,
          easing: ease,
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(beam, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
      Animated.delay(180),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 320,
        easing: ease,
        useNativeDriver: true,
        isInteraction: false,
      }),
    ]);
    animation.start(({ finished: completed }) => {
      if (completed) finish();
    });
    return () => {
      clearTimeout(deadline);
      animation.stop();
    };
  }, [shouldStart, resolved, reduceMotion, reveal, beam, opacity]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={({ nativeEvent: { layout: next } }) =>
        setLayout({ width: next.width, height: next.height })
      }
      style={[styles.overlay, { opacity }]}
    >
      <LinearGradient
        colors={["#0A0A0F", "#071A2C", colors.background]}
        style={StyleSheet.absoluteFillObject}
      />
      <Animated.View
        style={[
          styles.center,
          {
            opacity: showArtwork
              ? reveal.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })
              : 1,
          },
        ]}
      >
        <Image
          source={nativeMark}
          resizeMode="contain"
          fadeDuration={0}
          style={{
            width: markSize,
            height: markSize,
            borderRadius: markSize * 0.22,
          }}
        />
        {!showArtwork && <Text style={styles.wordmark}>CrossBeam</Text>}
      </Animated.View>
      {showArtwork && (
        <Animated.View
          style={[StyleSheet.absoluteFillObject, { opacity: reveal }]}
        >
          <Image
            source={source}
            resizeMode="cover"
            fadeDuration={0}
            onLoadEnd={() => setPainted(true)}
            onError={() => {
              setImageFailed(true);
              setPainted(true);
            }}
            style={{ width, height }}
          />
        </Animated.View>
      )}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.sweep,
          {
            width: width * 0.25,
            height: height * 1.5,
            top: -height * 0.25,
            opacity: beam.interpolate({
              inputRange: [0, 0.3, 0.7, 1],
              outputRange: [0, 0.12, 0.08, 0],
            }),
            transform: [
              {
                translateX: beam.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-width * 0.65, width * 1.35],
                }),
              },
              { rotate: "-27deg" },
            ],
          },
        ]}
      >
        <LinearGradient
          colors={["transparent", "#8CEBFF", "transparent"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFillObject}
        />
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10000,
    overflow: "hidden",
    backgroundColor: "#0A0A0F",
  },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  wordmark: {
    color: "#E0F8FF",
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: 1,
  },
  sweep: { position: "absolute", left: 0 },
});
