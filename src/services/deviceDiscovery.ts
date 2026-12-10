import { Device } from "@/types/domain";
import { PermissionsAndroid, Platform } from "react-native";
import { nativeCrossBeam } from "@/native/crossbeamNative";

export const discoverNearbyDevices = async (): Promise<Device[]> => {
  if (!(await nativeCrossBeam.isAvailable())) return [];
  return nativeCrossBeam.getDiscoveredDevices();
};

export const startNearbyDiscovery = async (): Promise<void> => {
  if (!(await nativeCrossBeam.isAvailable())) {
    throw new Error("Native discovery is unavailable in this runtime.");
  }
  if (Platform.OS === "android" && Number(Platform.Version) >= 33) {
    const permission = "android.permission.NEARBY_WIFI_DEVICES";
    const granted = await PermissionsAndroid.check(permission);
    if (!granted) {
      const result = await PermissionsAndroid.request(permission, {
        title: "Allow nearby Wi-Fi access",
        message:
          "CrossBeam needs Nearby Wi-Fi permission to discover Android phones and TVs and establish direct Wi-Fi connections. Your files are transferred locally and do not require internet.",
        buttonPositive: "Allow",
        buttonNegative: "Not now",
      });
      if (result !== PermissionsAndroid.RESULTS.GRANTED) {
        throw new Error(
          "Allow Nearby Wi-Fi permission to discover and connect to nearby devices.",
        );
      }
    }
  }
  await nativeCrossBeam.startDiscovery();
};

export const stopNearbyDiscovery = async (): Promise<void> => {
  await nativeCrossBeam.stopDiscovery();
};

export const addNearbyDeviceFoundListener =
  nativeCrossBeam.addPeerFoundListener;
export const addNearbyDeviceLostListener = nativeCrossBeam.addPeerLostListener;
