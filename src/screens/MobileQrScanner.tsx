import { Message } from "@/i18n/Message";
import { layoutDirection, LTR_LAYOUT } from "@/i18n/rtl";
import { useLanguage } from "@/i18n/useLanguage";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AppState,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Camera, CameraView } from "expo-camera";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { CrossBeamLogo } from "@/components/CrossBeamLogo";
import { FocusablePressable } from "@/components/FocusablePressable";
import { CrossBeamActivity } from "@/components/CrossBeamActivity";
import { PairingFrame } from "@/components/PairingFrame";
import { MotionView } from "@/components/MotionView";
import { useTheme } from "@/hooks/useTheme";
import { darkColors } from "@/theme/colors";
import { X } from "lucide-react-native";
import {
  nativeCrossBeam,
  type NativePairingPayload,
} from "@/native/crossbeamNative";
import { haptics } from "@/services/haptics";
import { friendlyErrorMessage } from "@/utils/userMessage";
import { parsePairingPayload } from "@/utils/pairing";
import type { Device } from "@/types/domain";

type Props = {
  onBack: () => void;
  onPaired?: (device: Device) => void;
  fileCount?: number;
};
type Phase =
  | "checking"
  | "permission"
  | "settings"
  | "preview"
  | "confirm"
  | "pairing"
  | "error";

const platformLabels = {
  android: "Android phone or tablet",
  "android-tv": "Android TV",
  ios: "iPhone or iPad",
};

export function MobileQrScanner(props: Props) {
  const [active, setActive] = useState(AppState.currentState === "active");
  const [session, setSession] = useState(0);
  const generation = useRef(0);
  useEffect(() => {
    const update = (state: string) => {
      if (state !== "active") setSession(++generation.current);
      setActive(state === "active");
    };
    const listener = AppState.addEventListener("change", update);
    update(AppState.currentState);
    return () => listener.remove();
  }, []);
  return (
    <GestureHandlerRootView style={styles.screen}>
      <SafeAreaProvider>
        {active && (
          <ScannerSession
            key={session}
            {...props}
            isCurrent={() => session === generation.current}
          />
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function ScannerSession({
  onBack,
  onPaired,
  fileCount = 0,
  isCurrent,
}: Props & { isCurrent: () => boolean }) {
  const { colors } = useTheme();
  const { t, count, rtl } = useLanguage();
  const [phase, setPhase] = useState<Phase>("checking");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [candidate, setCandidate] = useState<NativePairingPayload | null>(null);
  const live = useRef(true);
  const busy = useRef(false);
  const confirming = useRef(false);
  const { width, height } = useWindowDimensions();
  const size = Math.min(
    300,
    Math.round(width * 0.72),
    Math.round(height * 0.36),
  );

  useLayoutEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const current = () =>
    live.current && isCurrent() && AppState.currentState === "active";
  const close = () => {
    live.current = false;
    onBack();
  };
  async function checkPermission(request: boolean) {
    busy.current = true;
    confirming.current = false;
    setCandidate(null);
    setReady(false);
    setPhase("checking");
    try {
      const permission = request
        ? await Camera.requestCameraPermissionsAsync()
        : await Camera.getCameraPermissionsAsync();
      if (current())
        setPhase(
          permission.granted
            ? "preview"
            : permission.canAskAgain
              ? "permission"
              : "settings",
        );
    } catch {
      if (current()) {
        setError("Couldn't check camera access.");
        setPhase("error");
      }
    } finally {
      if (current()) busy.current = false;
    }
  }
  useEffect(() => {
    void checkPermission(false);
    // Each foreground session checks permission once, including returns from Settings.
  }, []);

  function scan({ data }: { data: string }) {
    if (!current() || !ready || busy.current) return;
    busy.current = true;
    try {
      setCandidate(parsePairingPayload(data));
      setPhase("confirm");
    } catch (cause) {
      void haptics.error();
      setReady(false);
      setError(friendlyErrorMessage(cause, "pairing"));
      setPhase("error");
    }
  }

  async function confirm() {
    if (!current() || !candidate || confirming.current) return;
    confirming.current = true;
    setPhase("pairing");
    try {
      const device = await nativeCrossBeam.addQrPeer(candidate);
      if (!current()) return;
      live.current = false;
      void haptics.success();
      if (onPaired) onPaired(device);
      else onBack();
    } catch (cause) {
      if (!current()) return;
      void haptics.error();
      setReady(false);
      setError(friendlyErrorMessage(cause, "pairing"));
      setPhase("error");
    }
  }
  const swipe = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetY(50)
    .onEnd((event) => {
      if (event.translationY > 100 && event.velocityY > 500) close();
    });
  const message = {
    checking: "Checking camera access…",
    permission: "Allow camera access to scan.",
    settings: "Allow camera access in Settings.",
    preview: ready
      ? "Fit the entire CrossBeam code inside the frame."
      : "Starting camera…",
    confirm: fileCount
      ? count(
          "Send {count} selected files to this device?",
          fileCount,
          {},
          "Send {count} selected file to this device?",
        )
      : "Choose the files you want to send to this device.",
    pairing: "Adding the device…",
    error,
  }[phase];

  return (
    <GestureDetector gesture={swipe}>
      <View style={[styles.screen, layoutDirection(rtl)]}>
        {phase === "preview" && (
          <CameraView
            facing="back"
            style={[StyleSheet.absoluteFill, LTR_LAYOUT]}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onCameraReady={() => {
              if (current()) setReady(true);
            }}
            onMountError={() => {
              if (!current() || busy.current) return;
              busy.current = true;
              setError("Camera unavailable. Try again.");
              setPhase("error");
            }}
            onBarcodeScanned={ready ? scan : undefined}
          />
        )}
        <SafeAreaView
          edges={["top", "left", "right"]}
          style={{ backgroundColor: colors.background }}
        >
          <View style={[styles.header, LTR_LAYOUT]}>
            <CrossBeamLogo size={32} animate={false} />
            <Message
              style={[styles.title, { color: colors.textPrimary }]}
              message={phase === "confirm" ? "Confirm device" : "Scan a device"}
            />
            <FocusablePressable
              accessibilityRole="button"
              accessibilityLabel={t("Close scanner")}
              onPress={close}
              style={styles.close}
            >
              <X color={colors.textPrimary} size={24} />
            </FocusablePressable>
          </View>
        </SafeAreaView>
        <SafeAreaView
          edges={["left", "right", "bottom"]}
          style={styles.content}
        >
          <ScrollView
            contentContainerStyle={styles.center}
            keyboardShouldPersistTaps="handled"
          >
            {phase === "preview" && (
              <View style={LTR_LAYOUT}>
                <PairingFrame size={size} scanner scanning={ready} />
              </View>
            )}
            <View
              style={[styles.panel, phase === "error" && styles.errorPanel]}
            >
              {(phase === "checking" ||
                phase === "pairing" ||
                (phase === "preview" && !ready)) && (
                <CrossBeamActivity size={32} />
              )}
              {phase === "confirm" && candidate && (
                <View style={styles.details}>
                  <CrossBeamActivity size={54} active repeat={false} />
                  <Text
                    accessibilityRole="header"
                    style={[styles.deviceName, LTR_LAYOUT]}
                  >
                    {candidate.name}
                  </Text>
                  <Text style={styles.hint}>
                    {t(platformLabels[candidate.platform])} ·{" "}
                    {t("Local network")}
                  </Text>
                </View>
              )}
              <View accessibilityLiveRegion="polite">
                <MotionView key={t(message)}>
                  <Text
                    style={[
                      styles.message,
                      {
                        writingDirection: rtl ? "rtl" : "ltr",
                        direction: "ltr",
                      },
                      phase === "error" && styles.errorText,
                    ]}
                  >
                    {t(message)}
                  </Text>
                </MotionView>
              </View>
              {phase === "preview" && ready && (
                <Message
                  style={styles.hint}
                  message="Use the same local network on both devices."
                />
              )}
              {phase === "confirm" && (
                <View style={[styles.confirmActions, LTR_LAYOUT]}>
                  <FocusablePressable
                    accessibilityRole="button"
                    accessibilityLabel={t("Cancel QR send")}
                    style={styles.cancel}
                    onPress={close}
                  >
                    <Text style={styles.cancelText}>{t("Cancel")}</Text>
                  </FocusablePressable>
                  <FocusablePressable
                    accessibilityRole="button"
                    accessibilityLabel={t("Confirm QR send")}
                    style={styles.action}
                    onPress={() => void confirm()}
                  >
                    <Text style={styles.actionText}>
                      {t(fileCount ? "Send" : "Choose files")}
                    </Text>
                  </FocusablePressable>
                </View>
              )}
              {(phase === "permission" ||
                phase === "settings" ||
                phase === "error") && (
                <FocusablePressable
                  accessibilityRole="button"
                  style={styles.action}
                  onPress={() => {
                    if (phase === "settings") {
                      void Linking.openSettings().catch(() => {
                        if (current()) {
                          setError("Allow camera access in Settings.");
                          setPhase("error");
                        }
                      });
                    } else void checkPermission(phase === "permission");
                  }}
                >
                  <Text style={styles.actionText}>
                    {t(
                      phase === "settings"
                        ? "Open settings"
                        : phase === "permission"
                          ? "Allow camera"
                          : "Try again",
                    )}
                  </Text>
                </FocusablePressable>
              )}
            </View>
          </ScrollView>
        </SafeAreaView>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: darkColors.backgroundElevated },
  content: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  close: {
    width: 48,
    height: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  title: { flex: 1, fontSize: 20, fontWeight: "700" },
  center: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
    gap: 20,
  },
  panel: {
    width: "100%",
    maxWidth: 360,
    alignItems: "center",
    gap: 10,
    backgroundColor: darkColors.backgroundElevated,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#234356",
    padding: 16,
  },
  errorPanel: { gap: 8, padding: 12 },
  errorText: { fontSize: 14 },
  message: {
    color: "white",
    textAlign: "center",
    fontSize: 16,
    lineHeight: 26,
    fontWeight: "600",
  },
  hint: {
    color: darkColors.textSecondary,
    textAlign: "center",
    fontSize: 14,
    lineHeight: 23,
  },
  details: { alignItems: "center", gap: 4, maxWidth: "100%" },
  deviceName: {
    color: darkColors.textPrimary,
    fontSize: 23,
    fontWeight: "800",
    textAlign: "center",
  },
  confirmActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  cancel: { minHeight: 48, justifyContent: "center", paddingHorizontal: 16 },
  cancelText: {
    color: darkColors.textPrimary,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 24,
  },
  action: {
    justifyContent: "center",
    minHeight: 48,
    borderRadius: 10,
    paddingHorizontal: 20,
    backgroundColor: darkColors.accentLight,
  },
  actionText: {
    color: darkColors.textInverse,
    textAlign: "center",
    lineHeight: 26,
    fontWeight: "700",
    fontSize: 16,
  },
});
