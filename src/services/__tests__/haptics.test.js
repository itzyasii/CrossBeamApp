import * as Haptics from "expo-haptics";
import { haptics } from "../haptics";

const mockPreferences = {
  navigationVibration: true,
  menuVibration: true,
  transferVibration: true,
};

jest.mock("@/store/appStore", () => ({
  useAppStore: { getState: () => mockPreferences },
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium" },
  NotificationFeedbackType: { Success: "success", Error: "error" },
}));

beforeEach(() => {
  mockPreferences.navigationVibration = true;
  mockPreferences.menuVibration = true;
  mockPreferences.transferVibration = true;
  jest.clearAllMocks();
});

test("tab and menu feedback use distinct strengths and settings", async () => {
  await haptics.light();
  await haptics.menu();
  expect(Haptics.impactAsync.mock.calls).toEqual([["light"], ["medium"]]);

  Haptics.impactAsync.mockClear();
  mockPreferences.menuVibration = false;
  await haptics.light();
  await haptics.menu();
  expect(Haptics.impactAsync.mock.calls).toEqual([["light"]]);
});

test("turning off transfer vibration leaves navigation feedback on", async () => {
  mockPreferences.transferVibration = false;
  await haptics.deviceFound();
  await haptics.success();
  await haptics.error();
  await haptics.light();
  expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  expect(Haptics.impactAsync.mock.calls).toEqual([["light"]]);
});
