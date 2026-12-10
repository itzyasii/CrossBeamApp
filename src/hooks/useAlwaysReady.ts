import { useEffect, useState, useRef } from "react";
import { AppState, Platform, Alert, PermissionsAndroid } from "react-native";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { initDatabase } from "@/store/database";

export async function configureAlwaysReady(
  enabled: boolean,
  requestPermission = true,
) {
  if (!Platform.isTV || Platform.OS !== "android") return;
  if (
    enabled &&
    requestPermission &&
    Number(Platform.Version) >= 33 &&
    !(await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    ))
  ) {
    const permission = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
    if (permission !== PermissionsAndroid.RESULTS.GRANTED) {
      Alert.alert(
        "Notifications unavailable",
        "Trusted transfers can still work, but incoming requests and progress may not be visible outside CrossBeam.",
      );
    }
  }
  const path = enabled ? (await initDatabase()).databasePath : "";
  await nativeCrossBeam.setAlwaysReady(enabled, path);
}

export function useAlwaysReady() {
  const [status, setStatus] = useState<{
    enabled: boolean;
    running: boolean;
    startOnBoot?: boolean;
  }>({ enabled: false, running: false });
  const [overlay, setOverlay] = useState({ enabled: false, granted: false });
  const [busy, setBusy] = useState(false);
  const changing = useRef(false);
  useEffect(() => {
    if (!Platform.isTV) return;
    let mounted = true;
    const refresh = () =>
      void nativeCrossBeam
        .getAlwaysReady()
        .then((value) => {
          if (mounted) setStatus(value);
        })
        .catch(() => {});
    const refreshOverlay = () =>
      void nativeCrossBeam
        .getTvApprovalOverlay()
        .then((value) => {
          if (mounted) setOverlay(value);
        })
        .catch(() => {});
    refresh();
    refreshOverlay();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        refresh();
        refreshOverlay();
      }
    });
    const timer = setInterval(() => {
      if (AppState.currentState === "active") refresh();
    }, 2000);
    return () => {
      mounted = false;
      subscription.remove();
      clearInterval(timer);
    };
  }, []);
  const change = async (enabled: boolean) => {
    if (changing.current) return;
    changing.current = true;
    setBusy(true);
    try {
      await configureAlwaysReady(enabled);
      setStatus(await nativeCrossBeam.getAlwaysReady());
    } catch (error) {
      Alert.alert(
        "Always Ready unavailable",
        error instanceof Error ? error.message : "Try again.",
      );
    } finally {
      changing.current = false;
      setBusy(false);
    }
  };
  const changeBoot = async (enabled: boolean) => {
    if (changing.current) return;
    changing.current = true;
    setBusy(true);
    try {
      await nativeCrossBeam.setAlwaysReadyBoot(enabled);
      setStatus(await nativeCrossBeam.getAlwaysReady());
    } catch (error) {
      Alert.alert(
        "Could not save startup preference",
        error instanceof Error ? error.message : "Try again.",
      );
    } finally {
      changing.current = false;
      setBusy(false);
    }
  };
  const changeOverlay = async (enabled: boolean) => {
    try {
      await nativeCrossBeam.setTvApprovalOverlay(enabled);
      setOverlay(await nativeCrossBeam.getTvApprovalOverlay());
    } catch (error) {
      Alert.alert(
        "TV overlay unavailable",
        error instanceof Error
          ? error.message
          : "Use standard notifications instead.",
      );
    }
  };
  return { ...status, overlay, busy, change, changeBoot, changeOverlay };
}
