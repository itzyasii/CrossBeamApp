import React, { useCallback, useEffect, useRef, useState } from "react";
import { Platform, RefreshControl, StyleSheet, Text, View } from "react-native";
import { CrossBeamActivity } from "@/components/CrossBeamActivity";
import { useTheme } from "@/hooks/useTheme";

// Keep the platform's native pull gesture and accessibility behavior, but
// replace its circular progress artwork with our branded progress overlay.
export function useBrandedRefresh(onRefresh: () => void | Promise<void>) {
  const [refreshing, setRefreshing] = useState(false);
  const [pulling, setPulling] = useState(false);
  const startY = useRef<number | null>(null);
  const atTop = useRef(true);
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const refresh = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setPulling(false);
    setRefreshing(true);
    const minimum = new Promise<void>((resolve) => setTimeout(resolve, 900));
    try {
      await Promise.all([Promise.resolve().then(onRefresh), minimum]);
    } catch (error) {
      console.warn("[Refresh] Refresh failed", error);
      await minimum;
    } finally {
      running.current = false;
      if (mounted.current) setRefreshing(false);
    }
  }, [onRefresh]);

  return {
    scrollProps: Platform.isTV ? {} : {
      scrollEventThrottle: 16,
      onScroll: (event: import("react-native").NativeSyntheticEvent<import("react-native").NativeScrollEvent>) => { atTop.current = event.nativeEvent.contentOffset.y <= 1; },
      onTouchStart: (event: import("react-native").GestureResponderEvent) => { startY.current = atTop.current ? event.nativeEvent.pageY : null; },
      onTouchMove: (event: import("react-native").GestureResponderEvent) => { if (startY.current !== null && !running.current) setPulling(event.nativeEvent.pageY - startY.current > 24); },
      onTouchEnd: () => { startY.current = null; setPulling(false); },
      onTouchCancel: () => { startY.current = null; setPulling(false); },
    },
    control: Platform.isTV ? undefined : (
      <RefreshControl
        refreshing={refreshing}
        onRefresh={refresh}
        progressViewOffset={-1000}
        colors={["#00000000"]}
        progressBackgroundColor="#00000000"
        tintColor="transparent"
      />
    ),
    indicator: !Platform.isTV && (refreshing || pulling) ? <BrandedRefreshIndicator refreshing={refreshing} /> : null,
  };
}

function BrandedRefreshIndicator({ refreshing }: { refreshing: boolean }) {
  const { colors } = useTheme();
  return (
    <View pointerEvents="none" style={styles.overlay}>
      <View accessibilityLiveRegion="polite" style={[styles.pill, {
        backgroundColor: colors.backgroundElevated, borderColor: colors.borderStrong,
      }]}>
        <CrossBeamActivity size={34} active={refreshing} />
        <Text style={[styles.label, { color: colors.textPrimary }]}>{refreshing ? "Refreshing…" : "Pull to refresh"}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: "absolute", top: 8, left: 0, right: 0, alignItems: "center", zIndex: 20 },
  pill: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1,
    borderRadius: 24, paddingVertical: 5, paddingHorizontal: 12, elevation: 4 },
  label: { fontSize: 13, fontWeight: "700" },
});
