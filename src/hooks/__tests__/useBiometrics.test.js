import React from "react";
import { act, create } from "react-test-renderer";
import { authenticateAsync } from "expo-local-authentication";
import { useBiometrics } from "../useBiometrics";

jest.mock("expo-local-authentication", () => ({
  authenticateAsync: jest.fn(),
  hasHardwareAsync: jest.fn().mockResolvedValue(false),
  isEnrolledAsync: jest.fn().mockResolvedValue(false),
}));

let view;
let biometric;

async function renderHook() {
  function TestScreen() {
    biometric = useBiometrics();
    return null;
  }
  await act(async () => {
    view = create(<TestScreen />);
  });
}

afterEach(async () => {
  if (view) await act(async () => view.unmount());
  jest.clearAllMocks();
});

test("lack of biometric enrollment does not bypass device authentication", async () => {
  authenticateAsync.mockResolvedValue({
    success: false,
    error: "not_enrolled",
  });
  await renderHook();

  await act(async () => {
    await expect(biometric.authenticate()).resolves.toBe(false);
  });

  expect(authenticateAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      disableDeviceFallback: false,
    }),
  );
});

test("successful system authentication unlocks the session", async () => {
  authenticateAsync.mockResolvedValue({ success: true });
  await renderHook();

  await act(async () => {
    await expect(biometric.authenticate()).resolves.toBe(true);
  });
});
