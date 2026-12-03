/**
 * Zustand store for app state management
 */

import { create } from "zustand";
import { LanguagePreference, normalizePreference } from "@/i18n/catalog";
import {
  Device,
  AppSettings,
  FeedbackPreferences,
  Transfer,
  TransferHistory,
} from "@/types";
import storage from "@/utils/storage";
import {
  DEFAULT_FEEDBACK_PREFERENCES,
  DEFAULT_SETTINGS,
} from "@/constants/config";
import { nativeCrossBeam } from "@/native/crossbeamNative";

type DeviceProfile = Pick<
  AppSettings,
  "profileName" | "profilePhotoUri" | "profileVisible" | "profileSetupComplete"
>;

type BooleanSetting =
  | "enableNotifications"
  | "autoTransfer"
  | "enableMeteredNetworks"
  | "tvKeepAwake"
  | "tvShowPairingQr"
  | "tvIncomingSound"
  | keyof FeedbackPreferences;

const defaultRuntimeSettings = {
  languagePreference: "system" as LanguagePreference,
  ...DEFAULT_FEEDBACK_PREFERENCES,
  tvKeepAwake: DEFAULT_SETTINGS.tvKeepAwake ?? false,
  tvReceiptTimeout: DEFAULT_SETTINGS.tvReceiptTimeout ?? 10,
  tvShowPairingQr: DEFAULT_SETTINGS.tvShowPairingQr ?? true,
  tvIncomingSound: DEFAULT_SETTINGS.tvIncomingSound ?? true,
  themePreference: DEFAULT_SETTINGS.themePreference ?? "system",
  biometricLockEnabled: DEFAULT_SETTINGS.biometricLockEnabled ?? false,
  enableNotifications: DEFAULT_SETTINGS.enableNotifications,
  autoTransfer: DEFAULT_SETTINGS.autoTransfer,
  enableMeteredNetworks: DEFAULT_SETTINGS.enableMeteredNetworks,
  profileName: DEFAULT_SETTINGS.profileName ?? "",
  profilePhotoUri: DEFAULT_SETTINGS.profilePhotoUri ?? null,
  profileVisible: DEFAULT_SETTINGS.profileVisible ?? false,
  profileSetupComplete: DEFAULT_SETTINGS.profileSetupComplete ?? false,
};

interface AppState extends FeedbackPreferences {
  // Devices
  discoveredDevices: Device[];
  connectedDevice: Device | null;
  setDiscoveredDevices: (devices: Device[]) => void;
  setConnectedDevice: (device: Device | null) => void;

  // Transfers
  activeTransfers: Transfer[];
  selectedTransfer: Transfer | null;
  transferHistory: TransferHistory[];
  setTransferHistory: (history: TransferHistory[]) => void;
  addTransfer: (transfer: Transfer) => void;
  updateTransfer: (transfer: Transfer) => void;
  removeTransfer: (transferId: string) => void;
  setSelectedTransfer: (transfer: Transfer | null) => void;
  loadTransferHistory: () => Promise<void>;

  // Settings
  languagePreference: LanguagePreference;
  setLanguagePreference: (value: LanguagePreference) => Promise<void>;
  themePreference: "system" | "light" | "dark";
  biometricLockEnabled: boolean;
  settingsLoaded: boolean;
  tvKeepAwake: boolean;
  tvReceiptTimeout: 5 | 10 | 15 | 30;
  tvShowPairingQr: boolean;
  tvIncomingSound: boolean;
  setTvReceiptTimeout: (value: 5 | 10 | 15 | 30) => Promise<void>;
  enableNotifications: boolean;
  autoTransfer: boolean;
  enableMeteredNetworks: boolean;
  profileName: string;
  profilePhotoUri: string | null;
  profileVisible: boolean;
  profileSetupComplete: boolean;
  updateSettings: (key: BooleanSetting, value: boolean) => Promise<void>;
  saveProfile: (profile: DeviceProfile) => Promise<void>;
  setThemePreference: (pref: "system" | "light" | "dark") => Promise<void>;
  setBiometricLock: (enabled: boolean) => Promise<void>;
  resetLocalData: () => Promise<void>;

  // Loading states
  isScanning: boolean;
  setIsScanning: (value: boolean) => void;
  isLoadingHistory: boolean;
}

export const useAppStore = create<AppState>((set) => ({
  // Devices
  discoveredDevices: [],
  connectedDevice: null,
  setDiscoveredDevices: (devices) => set({ discoveredDevices: devices }),
  setConnectedDevice: (device) => set({ connectedDevice: device }),

  // Transfers
  activeTransfers: [],
  selectedTransfer: null,
  transferHistory: [],
  setTransferHistory: (history) => set({ transferHistory: history }),
  addTransfer: (transfer) => {
    set((state) => ({
      activeTransfers: [...state.activeTransfers, transfer],
    }));
  },
  updateTransfer: (transfer) => {
    set((state) => ({
      activeTransfers: state.activeTransfers.map((t) =>
        t.id === transfer.id ? transfer : t,
      ),
      selectedTransfer:
        state.selectedTransfer?.id === transfer.id
          ? transfer
          : state.selectedTransfer,
    }));
  },
  removeTransfer: (transferId) => {
    set((state) => ({
      activeTransfers: state.activeTransfers.filter((t) => t.id !== transferId),
      selectedTransfer:
        state.selectedTransfer?.id === transferId
          ? null
          : state.selectedTransfer,
    }));
  },
  setSelectedTransfer: (transfer) => set({ selectedTransfer: transfer }),
  loadTransferHistory: async () => {
    set({ isLoadingHistory: true });
    try {
      const history = await storage.getTransferHistory();
      set({ transferHistory: history });
    } catch (error) {
      console.error("Error loading transfer history:", error);
    } finally {
      set({ isLoadingHistory: false });
    }
  },

  // Settings
  ...defaultRuntimeSettings,
  settingsLoaded: false,
  updateSettings: async (key, value) => {
    await storage.updateSetting(key, value);
    set({ [key]: value });
  },
  setTvReceiptTimeout: async (value) => {
    await storage.updateSettingsStrict({ tvReceiptTimeout: value });
    set({ tvReceiptTimeout: value });
  },
  saveProfile: async (profile) => {
    const updatedProfile = {
      profileName: profile.profileName?.trim() ?? "",
      profilePhotoUri: profile.profilePhotoUri ?? null,
      profileVisible: profile.profileVisible ?? false,
      profileSetupComplete: profile.profileSetupComplete ?? true,
      profileSetupVersion: 1,
    };
    await storage.updateSettingsStrict(updatedProfile);
    set(updatedProfile);
    await nativeCrossBeam.setDeviceProfile(
      updatedProfile.profileName,
      updatedProfile.profilePhotoUri,
      updatedProfile.profileVisible,
    );
  },
  setLanguagePreference: async (value) => {
    const languagePreference = normalizePreference(value);
    await storage.updateSettingsStrict({ languagePreference });
    set({ languagePreference });
  },
  setThemePreference: async (pref) => {
    await storage.updateSetting("themePreference", pref);
    set({ themePreference: pref });
  },
  setBiometricLock: async (enabled) => {
    await storage.updateSetting("biometricLockEnabled", enabled);
    set({ biometricLockEnabled: enabled });
  },
  resetLocalData: async () => {
    await storage.clearAllData();
    set({ ...defaultRuntimeSettings, transferHistory: [] });
  },

  // Loading states
  isScanning: false,
  setIsScanning: (value) => set({ isScanning: value }),
  isLoadingHistory: false,
}));

// Initialize settings from storage
(async () => {
  try {
    const settings = await storage.getSettings();
    useAppStore.setState({
      languagePreference: normalizePreference(settings.languagePreference),
      themePreference:
        settings.themePreference ?? defaultRuntimeSettings.themePreference,
      biometricLockEnabled:
        settings.biometricLockEnabled ??
        defaultRuntimeSettings.biometricLockEnabled,
      enableNotifications:
        settings.enableNotifications ??
        defaultRuntimeSettings.enableNotifications,
      autoTransfer:
        settings.autoTransfer ?? defaultRuntimeSettings.autoTransfer,
      enableMeteredNetworks:
        settings.enableMeteredNetworks ??
        defaultRuntimeSettings.enableMeteredNetworks,
      profileName: settings.profileName ?? defaultRuntimeSettings.profileName,
      profilePhotoUri:
        settings.profilePhotoUri ?? defaultRuntimeSettings.profilePhotoUri,
      profileVisible:
        settings.profileVisible ?? defaultRuntimeSettings.profileVisible,
      profileSetupComplete:
        settings.profileSetupComplete ??
        defaultRuntimeSettings.profileSetupComplete,
      hapticsEnabled: settings.hapticsEnabled,
      notificationSound: settings.notificationSound,
      touchSounds: settings.touchSounds,
      tvKeepAwake: settings.tvKeepAwake ?? defaultRuntimeSettings.tvKeepAwake,
      tvReceiptTimeout:
        settings.tvReceiptTimeout === 5 ||
        settings.tvReceiptTimeout === 15 ||
        settings.tvReceiptTimeout === 30
          ? settings.tvReceiptTimeout
          : 10,
      tvShowPairingQr:
        settings.tvShowPairingQr ?? defaultRuntimeSettings.tvShowPairingQr,
      tvIncomingSound:
        settings.tvIncomingSound ?? defaultRuntimeSettings.tvIncomingSound,
      settingsLoaded: true,
    });
  } catch (error) {
    console.error("Error loading settings:", error);
    useAppStore.setState({ settingsLoaded: true });
  }
})();
