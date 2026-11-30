import type { Device } from "@/types/domain";

export const canSendTo = (device: Device): boolean =>
  device.availability !== "unavailable" &&
  device.availability !== "connecting" &&
  Boolean(
    device.isTransferReady ||
    device.connection === "wifi-direct" ||
    device.wifiDirectAddress,
  );

export const deviceReadinessLabel = (device: Device): string => {
  if (device.availability === "unavailable") return "Unavailable";
  if (device.availability === "connecting") return "Connecting…";
  if (device.isTransferReady) {
    if (device.connection === "local-network" || device.connection === "lan")
      return "Ready · LAN";
    if (device.connection === "wifi-direct") return "Ready · Wi-Fi Direct";
    return "Ready to receive";
  }
  if (canSendTo(device)) return "Connect · Wi-Fi Direct";
  return "Open CrossBeam on this device";
};
