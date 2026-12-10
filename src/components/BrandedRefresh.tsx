import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  cancelAnimation,
  interpolate,
  Extrapolation,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useMotion } from "@/theme/motion";
import type { SharedValue } from "react-native-reanimated";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { ArrowDown, Check } from "lucide-react-native";
import { CrossBeamActivity } from "@/components/CrossBeamActivity";
import { useTheme } from "@/hooks/useTheme";
import { haptics } from "@/services/haptics";

const PULL_THRESHOLD = 96;
const PULL_START = 8;

// Own the release threshold instead of guessing the hidden native spinner's
// trigger distance. A simultaneous native gesture keeps ordinary scrolling intact.
export function useBrandedRefresh(onRefresh: () => void | Promise<void>) {
  const [refreshing, setRefreshing] = useState(false);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(false);
  const { reduceMotion } = useMotion();
  const pullAmount = useSharedValue(0);
  const reveal = useSharedValue(0);
  const shown = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
    if (!shown.current) {
      shown.current = true;
      setVisible(true);
      reveal.value = reduceMotion ? 1 : withTiming(1, { duration: 130 });
    }
  }, [reduceMotion, reveal]);
  const hide = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    shown.current = false;
    pullAmount.value = reduceMotion
      ? 0
      : withSpring(0, {
          damping: 18,
          stiffness: 190,
          mass: 0.75,
          overshootClamping: true,
        });
    reveal.value = reduceMotion
      ? 0
      : withTiming(0, { duration: 230, easing: Easing.inOut(Easing.cubic) });
    closeTimer.current = setTimeout(
      () => {
        if (mounted.current) setVisible(false);
      },
      reduceMotion ? 0 : 260,
    );
  }, [pullAmount, reduceMotion, reveal]);
  const atTop = useRef(true);
  const eligible = useRef(false);
  const armed = useRef(false);
  const running = useRef(false);
  const mounted = useRef(true);
  const callback = useRef(onRefresh);
  callback.current = onRefresh;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (closeTimer.current) clearTimeout(closeTimer.current);
      cancelAnimation(pullAmount);
      cancelAnimation(reveal);
    };
  }, [pullAmount, reveal]);

  const refresh = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    show();
    setReady(true);
    pullAmount.value = reduceMotion
      ? 0
      : withSpring(0, {
          damping: 15,
          stiffness: 180,
          mass: 0.8,
          overshootClamping: true,
        });
    setRefreshing(true);
    const minimum = new Promise<void>((resolve) => setTimeout(resolve, 900));
    try {
      await Promise.all([
        Promise.resolve().then(() => callback.current()),
        minimum,
      ]);
    } catch (error) {
      console.warn("[Refresh] Refresh failed", error);
      await minimum;
    } finally {
      running.current = false;
      if (mounted.current) {
        setRefreshing(false);
        setReady(false);
        hide();
      }
    }
  }, [hide, pullAmount, reduceMotion, show]);

  const gesture = useMemo(() => {
    const native = Gesture.Native();
    const pull = Gesture.Pan()
      .runOnJS(true)
      .enabled(!Platform.isTV)
      .activeOffsetY(8)
      .failOffsetX([-24, 24])
      .maxPointers(1)
      .onBegin(() => {
        eligible.current = atTop.current && !running.current;
        armed.current = false;
        if (eligible.current) setReady(false);
      })
      .onUpdate((event) => {
        if (!eligible.current || running.current) return;
        const next = Math.max(0, event.translationY);
        const resisted =
          next <= PULL_THRESHOLD
            ? next
            : PULL_THRESHOLD + (next - PULL_THRESHOLD) * 0.35;
        pullAmount.value = Math.min(resisted, PULL_THRESHOLD * 1.5);
        if (next > PULL_START) show();
        const nextReady = next >= PULL_THRESHOLD;
        if (nextReady !== armed.current) {
          if (nextReady) void haptics.light();
          setReady(nextReady);
          armed.current = nextReady;
        }
      })
      .onEnd((event) => {
        if (
          eligible.current &&
          event.translationY >= PULL_THRESHOLD &&
          !running.current
        ) {
          void refresh();
        }
      })
      .onFinalize(() => {
        const wasEligible = eligible.current;
        eligible.current = false;
        armed.current = false;
        if (wasEligible && !running.current && shown.current) hide();
      });
    return Gesture.Simultaneous(native, pull);
  }, [refresh, hide, pullAmount, show]);

  return {
    gesture,
    refresh,
    refreshing,
    scrollProps: Platform.isTV
      ? {}
      : {
          scrollEventThrottle: 16,
          onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
            atTop.current = event.nativeEvent.contentOffset.y <= 1;
          },
        },
    indicator:
      !Platform.isTV && visible ? (
        <BrandedRefreshIndicator
          refreshing={refreshing}
          ready={ready}
          pullAmount={pullAmount}
          reveal={reveal}
        />
      ) : null,
  };
}

export function BrandedRefreshGesture({
  gesture,
  children,
}: {
  gesture: ReturnType<typeof useBrandedRefresh>["gesture"];
  children: React.ReactElement;
}) {
  return Platform.isTV ? (
    children
  ) : (
    <GestureDetector gesture={gesture}>{children}</GestureDetector>
  );
}

function BrandedRefreshIndicator({
  refreshing,
  ready,
  pullAmount,
  reveal,
}: {
  refreshing: boolean;
  ready: boolean;
  pullAmount: SharedValue<number>;
  reveal: SharedValue<number>;
}) {
  const { colors } = useTheme();
  const { reduceMotion } = useMotion();
  const loading = useSharedValue(refreshing ? 1 : 0);
  useEffect(() => {
    loading.value = reduceMotion
      ? Number(refreshing)
      : withTiming(Number(refreshing), { duration: 200 });
  }, [refreshing, reduceMotion, loading]);
  const motion = useAnimatedStyle(() => {
    const p = Math.min(pullAmount.value / PULL_THRESHOLD, 1.5);
    return {
      opacity: reveal.value,
      transform: [
        {
          translateY: reduceMotion
            ? 0
            : interpolate(p, [0, 1, 1.5], [0, 26, 33], Extrapolation.CLAMP),
        },
        {
          scale: reduceMotion
            ? 1
            : interpolate(reveal.value, [0, 1], [0.78, 1]),
        },
        {
          scaleX: reduceMotion
            ? 1
            : interpolate(p, [0, 1, 1.5], [1, 0.96, 0.93]),
        },
        {
          scaleY: reduceMotion
            ? 1
            : interpolate(p, [0, 1, 1.5], [1, 1.1, 1.17]),
        },
      ],
    };
  });
  const neck = useAnimatedStyle(() => ({
    opacity: reduceMotion
      ? 0
      : reveal.value *
        (1 - loading.value) *
        interpolate(
          pullAmount.value,
          [0, 24, 96],
          [0, 0.5, 1],
          Extrapolation.CLAMP,
        ),
    transform: [
      {
        scaleY: Math.max(
          0.02,
          Math.min(pullAmount.value / PULL_THRESHOLD, 1.4),
        ),
      },
    ],
  }));
  const fill = useAnimatedStyle(() => ({
    width: `${Math.min(100, (pullAmount.value / PULL_THRESHOLD) * 100)}%`,
    opacity: 1 - loading.value,
  }));
  const arrow = useAnimatedStyle(() => ({
    transform: [
      {
        rotate: reduceMotion
          ? "0deg"
          : `${interpolate(pullAmount.value, [0, PULL_THRESHOLD], [0, 180], Extrapolation.CLAMP)}deg`,
      },
    ],
    opacity: 1 - loading.value,
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.overlay, motion]}>
      <Animated.View style={[styles.liquidNeck, neck]}>
        <Svg width={66} height={46} viewBox="0 0 66 46">
          <Path
            d="M0 0 C20 0 23 9 23 18 C23 29 12 38 4 46 H62 C54 38 43 29 43 18 C43 9 46 0 66 0 Z"
            fill={colors.backgroundElevated}
          />
        </Svg>
      </Animated.View>
      <View
        accessibilityLiveRegion="polite"
        style={[
          styles.pill,
          {
            backgroundColor: colors.backgroundElevated,
            borderColor:
              ready || refreshing ? colors.accentLight : colors.borderStrong,
          },
        ]}
      >
        <CrossBeamActivity size={30} active={refreshing} />
        <View style={styles.copy}>
          {/* Brand-owned refresh copy deliberately stays English in every locale. */}
          <Text style={[styles.label, { color: colors.textPrimary }]}>
            {refreshing
              ? "Refreshing…"
              : ready
                ? "Release to refresh"
                : "Pull to refresh"}
          </Text>
          <View
            style={[
              styles.track,
              {
                backgroundColor: refreshing
                  ? "transparent"
                  : colors.surfaceHover,
              },
            ]}
          >
            <Animated.View
              style={[
                styles.fill,
                { backgroundColor: colors.accentLight },
                fill,
              ]}
            />
          </View>
        </View>
        <Animated.View style={[styles.action, arrow]}>
          {ready ? (
            <Check size={18} color={colors.accentLight} />
          ) : (
            <ArrowDown size={18} color={colors.textSecondary} />
          )}
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    direction: "ltr",
    position: "absolute",
    top: 8,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 20,
  },
  liquidNeck: { position: "absolute", top: -30, alignSelf: "center" },
  action: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: {
    direction: "ltr",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 24,
    paddingVertical: 8,
    paddingHorizontal: 12,
    elevation: 4,
  },
  copy: { gap: 4, minWidth: 126 },
  track: { height: 3, borderRadius: 2, overflow: "hidden" },
  fill: { height: 3, borderRadius: 2 },
  label: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "left",
    writingDirection: "ltr",
  },
});
