import * as Haptics from "expo-haptics";
import { Platform } from "react-native";
import { haptics } from "../haptics";

const mockPreferences = { hapticsEnabled: true };

jest.mock("@/store/appStore", () => ({
  useAppStore: { getState: () => mockPreferences },
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn().mockResolvedValue(undefined),
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium" },
  NotificationFeedbackType: {
    Success: "success",
    Warning: "warning",
    Error: "error",
  },
}));

const originalOS = Object.getOwnPropertyDescriptor(Platform, "OS");
const originalTV = Object.getOwnPropertyDescriptor(Platform, "isTV");
const setPlatform = (os, tv) => {
  Object.defineProperty(Platform, "OS", { configurable: true, value: os });
  Object.defineProperty(Platform, "isTV", { configurable: true, value: tv });
};
beforeEach(() => {
  mockPreferences.hapticsEnabled = true;
  setPlatform("android", false);
  jest.clearAllMocks();
});
afterEach(() => {
  if (originalOS) Object.defineProperty(Platform, "OS", originalOS);
  else delete Platform.OS;
  if (originalTV) Object.defineProperty(Platform, "isTV", originalTV);
  else delete Platform.isTV;
});

test("tab and menu feedback use distinct strengths", async () => {
  await haptics.light();
  await haptics.menu();
  expect(Haptics.impactAsync.mock.calls).toEqual([["light"], ["medium"]]);
});

test("transfer feedback uses the appropriate notification pattern", async () => {
  await haptics.deviceFound();
  await haptics.success();
  await haptics.warning();
  await haptics.error();
  expect(Haptics.impactAsync.mock.calls).toEqual([["light"]]);
  expect(Haptics.notificationAsync.mock.calls).toEqual([
    ["success"],
    ["warning"],
    ["error"],
  ]);
});

test.each(["disabled", "tv", "web"])(
  "suppresses vibration when %s",
  async (reason) => {
    if (reason === "disabled") mockPreferences.hapticsEnabled = false;
    if (reason === "tv") setPlatform("android", true);
    if (reason === "web") setPlatform("web", false);
    for (const feedback of Object.values(haptics)) await feedback();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  },
);

test("handles unsupported device haptics without rejecting", async () => {
  Haptics.impactAsync.mockRejectedValueOnce(new Error("unsupported"));
  await expect(haptics.light()).resolves.toBeUndefined();
});
