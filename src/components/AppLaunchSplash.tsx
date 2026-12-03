import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { useMotion } from "@/theme/motion";
import { LinearGradient } from "expo-linear-gradient";

const portrait = require("../../assets/splash/launch-mobile.webp");
const landscape = require("../../assets/splash/launch-tv.webp");
const nativeMark = require("../../assets/splash/native-splash-mark.png");

interface Props {
  shouldStart: boolean;
  onReady: () => void;
  onFinish: () => void;
}

export const AppLaunchSplash = ({ shouldStart, onReady, onFinish }: Props) => {
  const { width, height } = useWindowDimensions();
  const { reduceMotion, resolved } = useMotion();
  const [painted, setPainted] = useState(false);
  const [layout, setLayout] = useState({ width: 0, height: 0 });
  const laidOut = layout.width > 0 && layout.height > 0;
  const [imageFailed, setImageFailed] = useState(false);
  const notified = useRef(false);
  const finished = useRef(false);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const opacity = useRef(new Animated.Value(1)).current;
  const artwork = useRef(new Animated.Value(0)).current;
  const beam = useRef(new Animated.Value(0)).current;
  const viewportWidth = layout.width || width;
  const viewportHeight = layout.height || height;
  const wide = Platform.isTV || viewportWidth > viewportHeight;
  const source = wide ? landscape : portrait;
  const asset = Image.resolveAssetSource(source);
  const ratio = asset?.width && asset?.height ? asset.width / asset.height : wide ? 16 / 9 : 9 / 16;
  const artWidth = Math.min(viewportWidth, viewportHeight * ratio);
  const artHeight = artWidth / ratio;

  // A failed image decode or unusually slow device cannot hold the OS splash forever.
  useEffect(() => {
    const timer = setTimeout(() => setPainted(true), 900);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!laidOut || !painted || notified.current) return;
    notified.current = true;
    onReady();
  }, [laidOut, painted, onReady]);

  useEffect(() => {
    if (!shouldStart) return;
    const finish = () => {
      if (finished.current) return;
      finished.current = true;
      finishRef.current();
    };
    // Do not wait indefinitely for an accessibility preference callback.
    const deadline = setTimeout(finish, 2400);
    if (!resolved) return () => clearTimeout(deadline);
    if (reduceMotion) {
      finish();
      return () => clearTimeout(deadline);
    }
    const ease = Easing.out(Easing.cubic);
    const sequence = Animated.sequence([
      Animated.parallel([
        Animated.timing(artwork, { toValue: 1, duration: 320, easing: ease, useNativeDriver: true, isInteraction: false }),
        Animated.timing(beam, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.quad), useNativeDriver: true, isInteraction: false }),
      ]),
      Animated.delay(450),
      Animated.timing(opacity, { toValue: 0, duration: 320, easing: ease, useNativeDriver: true, isInteraction: false }),
    ]);
    sequence.start(({ finished: completed }) => { if (completed) finish(); });
    return () => { clearTimeout(deadline); sequence.stop(); };
  }, [shouldStart, resolved, reduceMotion, artwork, beam, opacity]);

  const markSize = Math.min(viewportWidth * 0.42, viewportHeight * 0.34, 200);
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="auto"
      onLayout={({ nativeEvent: { layout: next } }) => setLayout({ width: next.width, height: next.height })}
      style={[styles.overlay, { opacity }]}
    >
      <Image source={nativeMark} resizeMode="contain" style={{ width: markSize, height: markSize }} />
      {!imageFailed && (
        <Animated.View style={[styles.artwork, { width: artWidth, height: artHeight, left: (viewportWidth - artWidth) / 2, top: (viewportHeight - artHeight) / 2, opacity: artwork }]}>
          <Image
            source={source}
            resizeMode="contain"
            fadeDuration={0}
            onLoadEnd={() => setPainted(true)}
            onError={() => { setImageFailed(true); setPainted(true); }}
            style={{ width: artWidth, height: artHeight }}
          />
          <Animated.View pointerEvents="none" style={[styles.sweep, {
            width: artWidth * 0.3,
            height: artHeight * 1.6,
            top: -artHeight * 0.3,
            opacity: beam.interpolate({ inputRange: [0, 0.3, 0.65, 1], outputRange: [0, 0.12, 0.09, 0] }),
            transform: [{ translateX: beam.interpolate({ inputRange: [0, 1], outputRange: [-artWidth * 0.6, artWidth * 1.3] }) }, { rotate: "-27deg" }],
          }]}>
            <LinearGradient colors={["transparent", "#8CEBFF", "transparent"]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFillObject} />
          </Animated.View>
        </Animated.View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10000,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: "#0A0A0F",
  },
  artwork: { position: "absolute", overflow: "hidden" },
  sweep: { position: "absolute", left: 0 },
});
