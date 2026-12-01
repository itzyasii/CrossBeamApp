import AsyncStorage from "@react-native-async-storage/async-storage";
import storage from "../storage";

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    multiRemove: jest.fn(),
    getAllKeys: jest.fn(),
  },
}));

const mockedStorage = jest.mocked(AsyncStorage);

describe("profile onboarding migration", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("starts onboarding when no settings have been stored", async () => {
    mockedStorage.getItem.mockResolvedValueOnce(null);

    const settings = await storage.getSettings();

    expect(settings.profileSetupComplete).toBe(false);
  });

  it("skips onboarding for users with existing settings", async () => {
    mockedStorage.getItem.mockResolvedValueOnce(
      JSON.stringify({ enableNotifications: false }),
    );

    const settings = await storage.getSettings();

    expect(settings.profileSetupComplete).toBe(true);
    expect(settings.enableNotifications).toBe(false);
  });

  it("preserves an explicit incomplete setup state", async () => {
    mockedStorage.getItem.mockResolvedValueOnce(
      JSON.stringify({ profileSetupComplete: false }),
    );

    const settings = await storage.getSettings();

    expect(settings.profileSetupComplete).toBe(false);
  });

  it("reports profile persistence failures to the onboarding flow", async () => {
    mockedStorage.getItem.mockResolvedValueOnce(null);
    mockedStorage.setItem.mockRejectedValueOnce(
      new Error("storage unavailable"),
    );

    await expect(
      storage.updateSettingsStrict({
        profileName: "Nearby phone",
        profileSetupComplete: true,
      }),
    ).rejects.toThrow("storage unavailable");
  });
});
