import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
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
  const [distance, setDistance] = useState(0);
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
    };
  }, []);

  const refresh = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setDistance(0);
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
      if (mounted.current) setRefreshing(false);
    }
  }, []);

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
      })
      .onUpdate((event) => {
        if (!eligible.current || running.current) return;
        const next = Math.max(0, event.translationY);
        setDistance(Math.min(next, PULL_THRESHOLD * 1.5));
        const ready = next >= PULL_THRESHOLD;
        if (ready && !armed.current) void haptics.light();
        armed.current = ready;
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
        eligible.current = false;
        armed.current = false;
        setDistance(0);
      });
    return Gesture.Simultaneous(native, pull);
  }, [refresh]);

  return {
    gesture,
    scrollProps: Platform.isTV
      ? {}
      : {
          scrollEventThrottle: 16,
          onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
            atTop.current = event.nativeEvent.contentOffset.y <= 1;
          },
        },
    indicator:
      !Platform.isTV && (refreshing || distance > PULL_START) ? (
        <BrandedRefreshIndicator refreshing={refreshing} distance={distance} />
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
  distance,
}: {
  refreshing: boolean;
  distance: number;
}) {
  const { colors } = useTheme();
  const progress = refreshing ? 1 : Math.min(distance / PULL_THRESHOLD, 1);
  const ready = progress >= 1;
  return (
    <View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          transform: [
            { translateY: refreshing ? 0 : Math.min(distance * 0.22, 22) },
          ],
        },
      ]}
    >
      <View
        accessibilityLiveRegion="polite"
        style={[
          styles.pill,
          {
            backgroundColor: colors.backgroundElevated,
            borderColor: ready ? colors.accentLight : colors.borderStrong,
          },
        ]}
      >
        <CrossBeamActivity size={30} active={refreshing} />
        <View style={styles.copy}>
          <Text style={[styles.label, { color: colors.textPrimary }]}>
            {refreshing
              ? "Refreshing…"
              : ready
                ? "Release to refresh"
                : "Pull to refresh"}
          </Text>
          {!refreshing && (
            <View
              style={[styles.track, { backgroundColor: colors.surfaceHover }]}
            >
              <View
                style={[
                  styles.fill,
                  {
                    width: `${progress * 100}%`,
                    backgroundColor: colors.accentLight,
                  },
                ]}
              />
            </View>
          )}
        </View>
        {!refreshing &&
          (ready ? (
            <Check size={18} color={colors.accentLight} />
          ) : (
            <ArrowDown size={18} color={colors.textSecondary} />
          ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 8,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 20,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 24,
    paddingVertical: 8,
    paddingHorizontal: 12,
    elevation: 4,
  },
  copy: { gap: 4 },
  track: { height: 3, borderRadius: 2, overflow: "hidden" },
  fill: { height: 3, borderRadius: 2 },
  label: { fontSize: 13, fontWeight: "700" },
});
