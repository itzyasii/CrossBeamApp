import React from "react";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

jest.mock("@/components/FocusablePressable", () => ({
  FocusablePressable: "ScannerAction",
}));
import { act, create } from "react-test-renderer";
import { AppState, StyleSheet } from "react-native";
import { Camera, CameraView } from "expo-camera";
import { SafeAreaView } from "react-native-safe-area-context";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { darkColors } from "@/theme/colors";
import { MobileQrScanner } from "../MobileQrScanner";

jest.mock("@/hooks/useTheme", () => ({
  useTheme: () => ({
    colors: jest.requireActual("@/theme/colors").darkColors,
    isDark: true,
  }),
}));
jest.mock("@/components/PairingFrame", () => ({
  PairingFrame: "PairingFrame",
}));
jest.mock("@/components/CrossBeamActivity", () => ({
  CrossBeamActivity: "Activity",
}));
jest.mock("@/components/CrossBeamLogo", () => ({ CrossBeamLogo: "Logo" }));
jest.mock("@/components/MotionView", () => ({ MotionView: "MotionView" }));
jest.mock("expo-camera", () => ({
  CameraView: "CameraView",
  Camera: {
    getCameraPermissionsAsync: jest.fn(),
    requestCameraPermissionsAsync: jest.fn(),
  },
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: "SafeAreaProvider",
  SafeAreaView: "SafeAreaView",
}));
jest.mock("react-native-gesture-handler", () => ({
  Gesture: {
    Pan: () => ({
      runOnJS() {
        return this;
      },
      activeOffsetY() {
        return this;
      },
      onEnd() {
        return this;
      },
    }),
  },
  GestureDetector: "GestureDetector",
  GestureHandlerRootView: "GestureHandlerRootView",
}));
jest.mock("lucide-react-native", () => ({ X: "CloseIcon" }));
jest.mock("@/native/crossbeamNative", () => ({
  nativeCrossBeam: { addQrPeer: jest.fn() },
}));
jest.mock("@/services/haptics", () => ({
  haptics: { success: jest.fn(), error: jest.fn() },
}));

jest.setTimeout(30000);

const data = JSON.stringify({
  scheme: "crossbeam-pair",
  version: 1,
  id: "tv",
  deviceKey: "key",
  name: "TV",
  platform: "android-tv",
  host: "192.168.0.2",
  port: 5500,
  expiresAt: Date.now() + 600000,
});

describe("mobile scanner lifecycle", () => {
  let screen, changeState;
  const onPaired = jest.fn();
  const onBack = jest.fn();
  const confirmButton = () =>
    screen.root.findAllByProps({ accessibilityLabel: "Confirm QR send" })[0];
  beforeEach(async () => {
    jest.clearAllMocks();
    AppState.currentState = "active";
    jest.spyOn(AppState, "addEventListener").mockImplementation((_, cb) => {
      changeState = (state) => {
        AppState.currentState = state;
        cb(state);
      };
      return { remove: jest.fn() };
    });
    Camera.getCameraPermissionsAsync.mockResolvedValue({ granted: true });
    await act(async () => {
      screen = create(
        <MobileQrScanner onPaired={onPaired} onBack={onBack} fileCount={2} />,
      );
    });
    await act(async () =>
      screen.root.findByType(CameraView).props.onCameraReady(),
    );
  });
  afterEach(async () => {
    if (screen) await act(async () => screen.unmount());
    jest.restoreAllMocks();
  });

  it("covers the top safe area with the header while the camera fills the screen", () => {
    const camera = screen.root.findByType(CameraView);
    const [header, content] = screen.root.findAllByType(SafeAreaView);

    expect(StyleSheet.flatten(camera.props.style)).toEqual({
      ...StyleSheet.flatten(StyleSheet.absoluteFill),
      direction: "ltr",
    });
    expect(camera.parent).toBe(header.parent);
    expect(header.props.edges).toEqual(["top", "left", "right"]);
    expect(StyleSheet.flatten(header.props.style).backgroundColor).toBe(
      darkColors.background,
    );
    expect(content.props.edges).toEqual(["left", "right", "bottom"]);
  });

  it("enables the decorative scan beam only when the camera is ready", async () => {
    const frame = screen.root.findByType("PairingFrame");
    expect(frame.props.scanner).toBe(true);
    expect(frame.props.scanning).toBe(true);
    await act(async () =>
      screen.root.findByType(CameraView).props.onBarcodeScanned({ data }),
    );
    expect(screen.root.findAllByType("PairingFrame")).toHaveLength(0);
  });

  it("releases the preview in the background and rechecks revoked permission", async () => {
    await act(async () => changeState("background"));
    expect(screen.root.findAllByType(CameraView)).toHaveLength(0);
    Camera.getCameraPermissionsAsync.mockResolvedValue({
      granted: false,
      canAskAgain: false,
    });
    await act(async () => changeState("active"));
    expect(screen.root.findAllByType(CameraView)).toHaveLength(0);
    expect(
      screen.root.findAllByProps({ children: "Open settings" }).length,
    ).toBeGreaterThan(0);
  });

  it("allows a deliberate retry after an unrelated QR code", async () => {
    await act(async () =>
      screen.root
        .findByType(CameraView)
        .props.onBarcodeScanned({ data: "other" }),
    );
    expect(nativeCrossBeam.addQrPeer).not.toHaveBeenCalled();
    expect(screen.root.findAllByType(CameraView)).toHaveLength(0);
    const retry = screen.root.findAll(
      (node) =>
        node.props.accessibilityRole === "button" &&
        !node.props.accessibilityLabel &&
        typeof node.props.onPress === "function",
    )[0];
    await act(async () => retry.props.onPress());
    await act(async () =>
      screen.root.findByType(CameraView).props.onCameraReady(),
    );
    nativeCrossBeam.addQrPeer.mockResolvedValue({ id: "tv" });
    await act(async () =>
      screen.root.findByType(CameraView).props.onBarcodeScanned({ data }),
    );
    expect(nativeCrossBeam.addQrPeer).not.toHaveBeenCalled();
    expect(
      screen.root.findAll(
        (node) =>
          Array.isArray(node.props.children) &&
          node.props.children.join("") === "Android TV · Local network",
      ).length,
    ).toBeGreaterThan(0);
    await act(async () => confirmButton().props.onPress());
    expect(onPaired).toHaveBeenCalledWith({ id: "tv" });
  });

  it("shows device details and leaves the peer untouched if sending is cancelled", async () => {
    await act(async () =>
      screen.root.findByType(CameraView).props.onBarcodeScanned({ data }),
    );
    expect(
      screen.root.findAllByProps({ children: "TV" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.root.findAllByProps({
        children: "Send 2 selected files to this device?",
      }).length,
    ).toBeGreaterThan(0);
    const cancel = screen.root.findAllByProps({
      accessibilityLabel: "Cancel QR send",
    })[0];
    await act(async () => cancel.props.onPress());
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(nativeCrossBeam.addQrPeer).not.toHaveBeenCalled();
    expect(onPaired).not.toHaveBeenCalled();
  });

  it.each(["background", "unmount"])(
    "ignores pending results after %s",
    async (action) => {
      let resolve;
      nativeCrossBeam.addQrPeer.mockReturnValue(
        new Promise((done) => {
          resolve = done;
        }),
      );
      const scan = screen.root.findByType(CameraView).props.onBarcodeScanned;
      await act(async () => {
        void scan({ data });
        void scan({ data });
      });
      expect(nativeCrossBeam.addQrPeer).not.toHaveBeenCalled();
      const confirm = confirmButton().props.onPress;
      await act(async () => {
        confirm();
        confirm();
      });
      expect(nativeCrossBeam.addQrPeer).toHaveBeenCalledTimes(1);
      expect(screen.root.findAllByType(CameraView)).toHaveLength(0);
      if (action === "background") {
        await act(async () => changeState("background"));
        await act(async () => changeState("active"));
        expect(screen.root.findAllByType(CameraView)).toHaveLength(1);
        expect(Camera.getCameraPermissionsAsync).toHaveBeenCalledTimes(2);
      } else {
        await act(async () => screen.unmount());
        screen = null;
      }
      await act(async () => resolve({ id: "tv" }));
      expect(onPaired).not.toHaveBeenCalled();
    },
  );
});
