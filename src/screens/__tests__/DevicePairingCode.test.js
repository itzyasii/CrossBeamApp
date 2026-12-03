import React from "react";

jest.mock("@/components/FocusablePressable", () => ({
  FocusablePressable: "PairingAction",
}));
import { act, create } from "react-test-renderer";
import { AppState } from "react-native";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { DevicePairingCode } from "../QRPairingScreen";

jest.mock("react-native-qrcode-svg", () => "QrCode");
jest.mock("react-native-reanimated", () => {
  const { View } = jest.requireActual("react-native");
  const builder = {
    duration: () => builder,
    reduceMotion: () => builder,
  };
  return {
    __esModule: true,
    default: { View },
    FadeIn: builder,
    ReduceMotion: { System: "system" },
  };
});
jest.mock("../MobileQrScanner", () => ({ MobileQrScanner: "Scanner" }));
jest.mock("@/components/CrossBeamActivity", () => ({
  CrossBeamActivity: "Activity",
}));
jest.mock("@/components/CrossBeamLogo", () => ({
  CrossBeamWordmark: "Wordmark",
}));
jest.mock("@/components/PairingFrame", () => ({
  PairingFrame: "PairingFrame",
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: "SafeAreaProvider",
  SafeAreaView: "SafeAreaView",
}));
jest.mock("@/hooks/useTheme", () => ({
  useTheme: () => ({ colors: jest.requireActual("@/theme/colors").darkColors }),
}));
jest.mock("@/native/crossbeamNative", () => ({
  nativeCrossBeam: { getPairingPayload: jest.fn() },
}));

let screen;
let onAppState;
const token = (character) => character.repeat(32);
const payload = (character, expiresInMs) => ({
  token: token(character),
  expiresInMs,
  expiresAt: Date.now() - 1,
});

beforeEach(() => {
  // React 19 async act uses real scheduling primitives to flush rendering.
  // Fake only the clocks needed by pairing renewal, not the act scheduler.
  jest.useFakeTimers({ doNotFake: ["setImmediate", "clearImmediate", "nextTick", "queueMicrotask"] });
  jest
    .spyOn(AppState, "addEventListener")
    .mockImplementation((event, handler) => {
      onAppState = handler;
      return { remove: jest.fn() };
    });
});

afterEach(async () => {
  if (screen) await act(async () => { screen.unmount(); });
  screen = undefined;
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.resetAllMocks();
  jest.restoreAllMocks();
});

test("uses the advertised lifetime and swaps in a new code before expiration", async () => {
  nativeCrossBeam.getPairingPayload
    .mockResolvedValueOnce(payload("a", 12_000))
    .mockResolvedValueOnce(payload("b", 600_000));

  await act(async () => {
    screen = create(<DevicePairingCode mobile />);
  });
  expect(screen.root.findByType("QrCode").props.value).toContain(token("a"));

  await act(async () => {
    jest.advanceTimersByTime(2_000);
    await Promise.resolve();
  });
  expect(nativeCrossBeam.getPairingPayload).toHaveBeenCalledTimes(2);
  expect(screen.root.findByType("QrCode").props.value).toContain(token("b"));
});

test("reserves the quiet zone inside the frame and removes the actual code when hidden", async () => {
  nativeCrossBeam.getPairingPayload.mockResolvedValue(payload("a", 600_000));
  await act(async () => { screen = create(<DevicePairingCode mobile />); });
  const qr = screen.root.findByType("QrCode").props;
  expect(qr.quietZone).toBeGreaterThan(0);
  expect(qr.size + qr.quietZone * 2).toBe(screen.root.findByType("PairingFrame").props.size - 20);
  expect(qr.color).toBe("#071524");
  expect(qr.backgroundColor).toBe("#FFFFFF");
  expect(qr.ecl).toBe("H");
  await act(async () => screen.update(<DevicePairingCode mobile hidden />));
  expect(screen.root.findAllByType("QrCode")).toHaveLength(0);
});

test("checks for a fresh code when Receive comes back to the foreground", async () => {
  nativeCrossBeam.getPairingPayload
    .mockResolvedValueOnce(payload("a", 600_000))
    .mockResolvedValueOnce(payload("c", 600_000));
  await act(async () => {
    screen = create(<DevicePairingCode mobile />);
  });

  await act(async () => onAppState("background"));
  await act(async () => onAppState("active"));

  expect(nativeCrossBeam.getPairingPayload).toHaveBeenCalledTimes(2);
  expect(screen.root.findByType("QrCode").props.value).toContain(token("c"));
});
