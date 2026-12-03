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

test("sound and global haptic preferences are saved independently", async () => {
  await Promise.all([
    StorageService.updateSetting("hapticsEnabled", false),
    StorageService.updateSetting("notificationSound", false),
    StorageService.updateSetting("touchSounds", false),
  ]);
  await expect(StorageService.getSettings()).resolves.toMatchObject({
    hapticsEnabled: false,
    notificationSound: false,
    touchSounds: false,
  });

  await StorageService.updateSetting("hapticsEnabled", true);
  await expect(StorageService.getSettings()).resolves.toMatchObject({
    hapticsEnabled: true,
    notificationSound: false,
    touchSounds: false,
  });
});

test("migrates a legacy disabled vibration setting unless a global preference exists", async () => {
  const AsyncStorage = require("@react-native-async-storage/async-storage").default;
  const { APP_CONFIG } = require("@/constants/config");
  const key = APP_CONFIG.storage.settingsStorageKey;
  await AsyncStorage.setItem(key, JSON.stringify({ menuVibration: false }));
  await expect(StorageService.getSettings()).resolves.toMatchObject({ hapticsEnabled: false });
  await StorageService.updateSetting("hapticsEnabled", true);
  await expect(StorageService.getSettings()).resolves.toMatchObject({ hapticsEnabled: true });
});
