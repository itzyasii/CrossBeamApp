import type { Device } from "@/types/domain";
import { mergeDiscoveredDevices } from "@/utils/deviceMerge";

const television: Device = {
  id: "peer-tv",
  deviceKey: "tv",
  name: "Living Room",
  platform: "android-tv",
  connection: "local-network",
  isTransferReady: true,
  lastSeenAt: 1,
};

describe("nearby device identity", () => {
  it("keeps equally named devices with different identities separate", () => {
    const direct: Device = {
      ...television,
      id: "peer-wifi-other",
      deviceKey: "wifi-other",
      connection: "wifi-direct",
      isTransferReady: false,
      wifiDirectAddress: "02:00:00:00:00:01",
    };
    expect(mergeDiscoveredDevices([direct, television])).toEqual([
      television,
      direct,
    ]);
  });

  it("keeps the LAN route when BLE discovers the same identity", () => {
    const bluetooth: Device = {
      ...television,
      connection: "ble",
      isTransferReady: false,
      lastSeenAt: 2,
    };
    expect(mergeDiscoveredDevices([bluetooth, television])).toEqual([
      expect.objectContaining({
        id: television.id,
        isTransferReady: true,
        connection: "local-network",
        availableConnections: ["local-network", "ble"],
      }),
    ]);
  });

  it("preserves a profile photo when the preferred route has no photo", () => {
    const bluetooth: Device = {
      ...television,
      connection: "ble",
      isTransferReady: false,
      profilePhoto: "cGhvdG8=",
    };
    const lan: Device = { ...television, profilePhoto: undefined };

    expect(mergeDiscoveredDevices([bluetooth, lan])).toEqual([
      expect.objectContaining({
        connection: "local-network",
        profilePhoto: "cGhvdG8=",
      }),
    ]);
  });

  it("keeps one fast route and retains the same peer's Wi-Fi Direct fallback", () => {
    const direct: Device = {
      ...television,
      connection: "wifi-direct",
      isTransferReady: false,
      wifiDirectAddress: "02:00:00:00:00:01",
      lastSeenAt: 2,
    };
    expect(mergeDiscoveredDevices([direct, television])).toEqual([
      expect.objectContaining({
        id: television.id,
        connection: "local-network",
        isTransferReady: true,
        wifiDirectAddress: direct.wifiDirectAddress,
        availableConnections: ["local-network", "wifi-direct"],
      }),
    ]);
  });
});
