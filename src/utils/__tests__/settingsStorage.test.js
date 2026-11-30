import { StorageService } from "../storage";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

beforeEach(async () => {
  await StorageService.clearAllData();
});

test("overlapping updates persist both settings", async () => {
  await Promise.all([
    StorageService.updateSetting("themePreference", "dark"),
    StorageService.updateSetting("enableMeteredNetworks", true),
  ]);

  await expect(StorageService.getSettings()).resolves.toMatchObject({
    themePreference: "dark",
    enableMeteredNetworks: true,
  });
});

test("a queued reset clears updates made before it", async () => {
  await Promise.all([
    StorageService.updateSetting("enableNotifications", false),
    StorageService.clearAllData(),
  ]);

  await expect(StorageService.getSettings()).resolves.toMatchObject({
    enableNotifications: true,
  });
});
