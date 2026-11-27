import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ActivityIndicator, AppState, Linking, Pressable, ScrollView, StyleSheet,
  Text, View, useWindowDimensions,
} from "react-native";
import { Camera, CameraView } from "expo-camera";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { haptics } from "@/services/haptics";
import { parsePairingPayload } from "@/utils/pairing";
import type { Device } from "@/types/domain";

type Props = { onBack: () => void; onPaired?: (device: Device) => void };
type Phase = "checking" | "permission" | "settings" | "preview" | "pairing" | "error";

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
        {active && <ScannerSession key={session} {...props} isCurrent={() => session === generation.current} />}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function ScannerSession({ onBack, onPaired, isCurrent }: Props & { isCurrent: () => boolean }) {
  const [phase, setPhase] = useState<Phase>("checking");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const live = useRef(true);
  const busy = useRef(false);
  const { width, height } = useWindowDimensions();
  const size = Math.min(300, Math.round(width * 0.72), Math.round(height * 0.36));

  useLayoutEffect(() => {
    live.current = true;
    return () => { live.current = false; };
  }, []);

  const current = () => live.current && isCurrent() && AppState.currentState === "active";
  const close = () => {
    live.current = false;
    onBack();
  };
  async function checkPermission(request: boolean) {
    busy.current = true;
    setReady(false);
    setPhase("checking");
    try {
      const permission = request
        ? await Camera.requestCameraPermissionsAsync()
        : await Camera.getCameraPermissionsAsync();
      if (current()) setPhase(permission.granted ? "preview" : permission.canAskAgain ? "permission" : "settings");
    } catch {
      if (current()) {
        setError("Camera access could not be checked. Try again.");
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

  async function scan({ data }: { data: string }) {
    if (!current() || !ready || busy.current) return;
    busy.current = true;
    setPhase("pairing");
    try {
      const device = await nativeCrossBeam.addQrPeer(parsePairingPayload(data));
      if (!current()) return;
      live.current = false;
      void haptics.success();
      if (onPaired) onPaired(device);
      else onBack();
    } catch (cause) {
      if (!current()) return;
      void haptics.error();
      setReady(false);
      setError(cause instanceof Error ? cause.message : "Pairing failed. Check that both devices are on the same network.");
      setPhase("error");
    }
  }
  const swipe = Gesture.Pan().runOnJS(true).activeOffsetY(50).onEnd((event) => {
    if (event.translationY > 100 && event.velocityY > 500) close();
  });
  const message = {
    checking: "Checking camera access…",
    permission: "Allow camera access to scan the code on your other device.",
    settings: "Enable camera access for CrossBeam in your device settings.",
    preview: ready ? "Fit the entire CrossBeam code inside the frame." : "Starting camera…",
    pairing: "Adding the device…",
    error,
  }[phase];

  return (
    <GestureDetector gesture={swipe}>
      <View style={styles.screen}>
        {phase === "preview" && (
          <CameraView facing="back" style={StyleSheet.absoluteFill}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onCameraReady={() => { if (current()) setReady(true); }}
            onMountError={() => {
              if (!current() || busy.current) return;
              busy.current = true;
              setError("The camera could not start. Close any other app using it and try again.");
              setPhase("error");
            }}
            onBarcodeScanned={ready ? scan : undefined}
          />
        )}
        <SafeAreaView style={styles.content}>
          <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close scanner" onPress={close} style={styles.close}>
              <X color="white" size={24} />
            </Pressable>
            <Text style={styles.title}>Scan a device</Text>
          </View>
          <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
            {phase === "preview" && <View pointerEvents="none" style={[styles.frame, { width: size, height: size }]} />}
            <View style={styles.panel}>
              {(phase === "checking" || phase === "pairing" || (phase === "preview" && !ready)) && <ActivityIndicator color="white" />}
              <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>
              {phase === "preview" && ready && <Text style={styles.hint}>Connect both devices to the same local network.</Text>}
              {(phase === "permission" || phase === "settings" || phase === "error") && (
                <Pressable accessibilityRole="button" style={styles.action} onPress={() => {
                  if (phase === "settings") {
                    void Linking.openSettings().catch(() => {
                      if (current()) {
                        setError("Open your device settings and allow camera access for CrossBeam.");
                        setPhase("error");
                      }
                    });
                  } else void checkPermission(phase === "permission");
                }}>
                  <Text style={styles.actionText}>{phase === "settings" ? "Open settings" : phase === "permission" ? "Allow camera" : "Try again"}</Text>
                </Pressable>
              )}
            </View>
          </ScrollView>
        </SafeAreaView>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#101519" },
  content: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, padding: 8, backgroundColor: "#101519E8" },
  close: { width: 48, height: 48, justifyContent: "center", alignItems: "center" },
  title: { color: "white", fontSize: 20, fontWeight: "700" },
  center: { flexGrow: 1, justifyContent: "center", alignItems: "center", padding: 16, gap: 20 },
  frame: { borderWidth: 3, borderColor: "#82ECDF", borderRadius: 18 },
  panel: { width: "100%", maxWidth: 360, alignItems: "center", gap: 10, backgroundColor: "#101519EE", borderRadius: 14, padding: 16 },
  message: { color: "white", textAlign: "center", fontSize: 16, fontWeight: "600" },
  hint: { color: "#CAD8D7", textAlign: "center", fontSize: 14 },
  action: { justifyContent: "center", minHeight: 48, borderRadius: 10, paddingHorizontal: 20, backgroundColor: "#82ECDF" },
  actionText: { color: "#102722", fontWeight: "700", fontSize: 16 },
});
