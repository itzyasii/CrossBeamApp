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
  if (device.isTransferReady) return "Ready to receive";
  if (canSendTo(device)) return "Connect to send";
  return "Open CrossBeam on this device";
};
