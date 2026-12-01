/**
 * AsyncStorage persistence service
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { TransferHistory, AppSettings } from "@/types";
import { APP_CONFIG, DEFAULT_SETTINGS } from "@/constants/config";

const parseStoredJson = <T>(value: string | null, fallback: T): T => {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch (error) {
    console.warn("Ignoring invalid stored JSON:", error);
    return fallback;
  }
};

class StorageServiceImpl {
  private settingsWrites = Promise.resolve();

  /**
   * Save transfer history
   */
  async addToTransferHistory(transfer: TransferHistory): Promise<void> {
    try {
      const history = await this.getTransferHistory();
      const updated = [transfer, ...history].slice(
        0,
        APP_CONFIG.storage.maxHistoryItems,
      );
      await AsyncStorage.setItem(
        APP_CONFIG.storage.historyStorageKey,
        JSON.stringify(updated),
      );
    } catch (error) {
      console.error("Error adding to transfer history:", error);
    }
  }

  async saveTransfer(transfer: TransferHistory): Promise<void> {
    await this.addToTransferHistory(transfer);
  }

  /**
   * Get transfer history
   */
  async getTransferHistory(): Promise<TransferHistory[]> {
    try {
      const data = await AsyncStorage.getItem(
        APP_CONFIG.storage.historyStorageKey,
      );
      return parseStoredJson<TransferHistory[]>(data, []);
    } catch (error) {
      console.error("Error getting transfer history:", error);
      return [];
    }
  }

  /**
   * Clear transfer history
   */
  async clearTransferHistory(): Promise<void> {
    try {
      await AsyncStorage.removeItem(APP_CONFIG.storage.historyStorageKey);
    } catch (error) {
      console.error("Error clearing transfer history:", error);
    }
  }

  /**
   * Delete specific transfer from history
   */
  async deleteTransferFromHistory(transferId: string): Promise<void> {
    try {
      const history = await this.getTransferHistory();
      const updated = history.filter((t) => t.transferId !== transferId);
      await AsyncStorage.setItem(
        APP_CONFIG.storage.historyStorageKey,
        JSON.stringify(updated),
      );
    } catch (error) {
      console.error("Error deleting transfer from history:", error);
    }
  }

  /**
   * Save paired device
   */
  async savePairedDevice(deviceId: string, deviceName: string): Promise<void> {
    try {
      const devices = await this.getPairedDevices();
      if (!devices.find((d) => d.id === deviceId)) {
        devices.push({ id: deviceId, name: deviceName, pairedAt: Date.now() });
        await AsyncStorage.setItem(
          APP_CONFIG.storage.devicesStorageKey,
          JSON.stringify(devices),
        );
      }
    } catch (error) {
      console.error("Error saving paired device:", error);
    }
  }

  /**
   * Get paired devices
   */
  async getPairedDevices(): Promise<
    Array<{ id: string; name: string; pairedAt: number }>
  > {
    try {
      const data = await AsyncStorage.getItem(
        APP_CONFIG.storage.devicesStorageKey,
      );
      return parseStoredJson<
        Array<{ id: string; name: string; pairedAt: number }>
      >(data, []);
    } catch (error) {
      console.error("Error getting paired devices:", error);
      return [];
    }
  }

  /**
   * Remove paired device
   */
  async removePairedDevice(deviceId: string): Promise<void> {
    try {
      const devices = await this.getPairedDevices();
      const updated = devices.filter((d) => d.id !== deviceId);
      await AsyncStorage.setItem(
        APP_CONFIG.storage.devicesStorageKey,
        JSON.stringify(updated),
      );
    } catch (error) {
      console.error("Error removing paired device:", error);
    }
  }

  /**
   * Get app settings
   */
  async getSettings(): Promise<AppSettings> {
    try {
      const data = await AsyncStorage.getItem(
        APP_CONFIG.storage.settingsStorageKey,
      );
      const settings = parseStoredJson<
        Partial<AppSettings> & {
          navigationVibration?: boolean;
          menuVibration?: boolean;
          transferVibration?: boolean;
        }
      >(data, {});
      return {
        ...DEFAULT_SETTINGS,
        ...settings,
        hapticsEnabled:
          settings.hapticsEnabled ??
          (settings.navigationVibration !== false &&
            settings.menuVibration !== false &&
            settings.transferVibration !== false),
        // Earlier releases inferred completion from any saved settings. Only
        // trust that flag after this migration has been recorded; otherwise
        // infer completion from legacy profile data.
        profileSetupComplete:
          settings.profileSetupComplete === false
            ? false
            : settings.profileSetupVersion === 1
              ? Boolean(settings.profileSetupComplete)
              : Boolean(
                  settings.profileName?.trim() ||
                    settings.profilePhotoUri ||
                    settings.profileVisible,
                ),
      };
    } catch (error) {
      console.error("Error getting settings:", error);
      return DEFAULT_SETTINGS;
    }
  }

  /**
   * Update specific setting
   */
  async updateSetting(key: string, value: any): Promise<void> {
    await this.updateSettings({ [key]: value });
  }

  /**
   * Update all settings
   */
  async updateSettings(settings: Partial<AppSettings>): Promise<void> {
    await this.enqueueSettingsWrite(settings).catch(() => undefined);
  }

  async updateSettingsStrict(settings: Partial<AppSettings>): Promise<void> {
    await this.enqueueSettingsWrite(settings);
  }

  private enqueueSettingsWrite(settings: Partial<AppSettings>): Promise<void> {
    const write = this.settingsWrites.then(async () => {
      const current = await this.getSettings();
      const updated = { ...current, ...settings };
      await AsyncStorage.setItem(
        APP_CONFIG.storage.settingsStorageKey,
        JSON.stringify(updated),
      );
    });
    this.settingsWrites = write.catch((error) => {
      console.error("Error updating settings:", error);
    });
    return write;
  }

  /**
   * Clear all data
   */
  async clearAllData(): Promise<void> {
    this.settingsWrites = this.settingsWrites
      .then(async () => {
        await AsyncStorage.multiRemove([
          APP_CONFIG.storage.historyStorageKey,
          APP_CONFIG.storage.devicesStorageKey,
          APP_CONFIG.storage.settingsStorageKey,
        ]);
      })
      .catch((error) => {
        console.error("Error clearing all data:", error);
      });
    await this.settingsWrites;
  }

  /**
   * Get storage size info
   */
  async getStorageInfo(): Promise<{ used: number; free: number }> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      let used = 0;
      for (const key of keys) {
        const value = await AsyncStorage.getItem(key);
        if (value) {
          used += value.length;
        }
      }
      // Note: This is an approximate calculation
      return { used, free: 0 };
    } catch (error) {
      console.error("Error getting storage info:", error);
      return { used: 0, free: 0 };
    }
  }
}

const storageService = new StorageServiceImpl();

export { storageService as StorageService };
export default storageService;
