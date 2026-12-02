import { useCallback, useEffect, useRef, useState } from "react";
import * as Network from "expo-network";

import {
  addNearbyDeviceFoundListener,
  addNearbyDeviceLostListener,
  discoverNearbyDevices,
  stopNearbyDiscovery,
} from "@/services/deviceDiscovery";
import { Device } from "@/types/domain";
import { mergeDiscoveredDevices } from "@/utils/deviceMerge";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { haptics } from "@/services/haptics";
import { friendlyErrorMessage } from "@/utils/userMessage";

const AUTO_REFRESH_MS = 12_000;
const STALE_UNREADY_PEER_MS = 30_000;

const describeRoute = (
  device: Device,
  networkType: Network.NetworkStateType | undefined,
): Device => {
  if (device.availability === "connecting") {
    return { ...device, statusMessage: "Connecting…" };
  }
  if (device.availability === "unavailable") {
    return { ...device, statusMessage: "Not available right now" };
  }
  if (device.isTransferReady && device.connection === "local-network") {
    return { ...device, statusMessage: "Ready to share" };
  }
  if (device.isTransferReady && device.connection === "wifi-direct") {
    return { ...device, statusMessage: "Ready to share" };
  }
  if (device.connection === "wifi-direct" || device.wifiDirectAddress) {
    return { ...device, statusMessage: "Nearby — tap Connect" };
  }
  if (device.connection === "ble") {
    return {
      ...device,
      statusMessage:
        networkType === Network.NetworkStateType.WIFI ||
        networkType === Network.NetworkStateType.ETHERNET
          ? "Nearby, but not ready yet"
          : "Nearby — turn on Wi-Fi to connect",
    };
  }
  return device;
};

const discoveryMessage = (
  networkType: Network.NetworkStateType | undefined,
  deviceCount: number,
  readyCount: number,
): string => {
  if (deviceCount > 0) return `${deviceCount} found · ${readyCount} ready`;
  if (networkType === Network.NetworkStateType.CELLULAR) {
    return "Turn on Wi-Fi to find devices.";
  }
  if (networkType === Network.NetworkStateType.NONE) {
    return "Connect to Wi-Fi or Ethernet.";
  }
  return "No devices yet. Check the other device.";
};

export const useDeviceDiscovery = (enabled = true) => {
  const [devices, setDevices] = useState<Device[]>([]);
  const devicesRef = useRef<Device[]>([]);
  const discoveryGeneration = useRef(0);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const refreshInFlight = useRef<Promise<void> | null>(null);
  const [lastRefreshAt, setLastRefreshAt] = useState<number | null>(null);
  const networkTypeRef = useRef<Network.NetworkStateType | undefined>(
    undefined,
  );
  const [networkType, setNetworkType] = useState<Network.NetworkStateType>();
  const [discoveryProblem, setDiscoveryProblem] = useState<string | null>(null);
  const reportDiscoveryProblem = useCallback((error: unknown) => {
    setDiscoveryProblem(friendlyErrorMessage(error, "discovery"));
  }, []);

  useEffect(() => {
    devicesRef.current = devices;
  }, [devices]);

  const refreshDevices = useCallback(() => {
    if (refreshInFlight.current) return refreshInFlight.current;
    const generation = discoveryGeneration.current;
    const refresh = async () => {
      try {
        const currentNetwork = await Network.getNetworkStateAsync().catch(
          () => ({ type: networkTypeRef.current }),
        );
        const routeType = currentNetwork.type ?? networkTypeRef.current;
        networkTypeRef.current = routeType;
        setNetworkType(routeType);
        const capabilities = await nativeCrossBeam.getCapabilities();
        const result = mergeDiscoveredDevices(
          await discoverNearbyDevices(),
        ).map((device) => describeRoute(device, routeType));
        if (generation !== discoveryGeneration.current || !enabledRef.current)
          return;
        setDevices(result);
        setLastRefreshAt(Date.now());
        setDiscoveryProblem(
          capabilities.length ? null : "Nearby sharing is unavailable.",
        );
      } catch (error) {
        if (generation === discoveryGeneration.current && enabledRef.current)
          reportDiscoveryProblem(error);
      }
    };
    const pending = refresh().finally(() => {
      refreshInFlight.current = null;
    });
    refreshInFlight.current = pending;
    return pending;
  }, [reportDiscoveryProblem]);

  useEffect(() => {
    void Network.getNetworkStateAsync()
      .then((state) => {
        networkTypeRef.current = state.type;
        setNetworkType(state.type);
      })
      .catch(() => {});
    const subscription = Network.addNetworkStateListener((state) => {
      networkTypeRef.current = state.type;
      setNetworkType(state.type);
      const current = devicesRef.current;
      const updated = current.map((device) =>
        describeRoute(device, state.type),
      );
      setDevices(updated);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!enabled) {
      discoveryGeneration.current += 1;
      devicesRef.current = [];
      setDevices([]);
      setDiscoveryProblem(null);
      return;
    }

    const removeFound = addNearbyDeviceFoundListener((device) => {
      setDevices((current) => {
        const merged = mergeDiscoveredDevices([
          device,
          ...current.filter((item) => item.id !== device.id),
        ]).map((item) => describeRoute(item, networkTypeRef.current));
        const alreadyFound = current.some(
          (item) =>
            item.id === device.id ||
            (item.deviceKey && item.deviceKey === device.deviceKey),
        );
        if (!alreadyFound) {
          void haptics.deviceFound();
        }
        return merged;
      });
      setLastRefreshAt(Date.now());
    });

    const removeLost = addNearbyDeviceLostListener((id) => {
      setDevices((current) =>
        current.filter((device) => device.id !== id && device.deviceKey !== id),
      );
      setLastRefreshAt(Date.now());
    });

    return () => {
      removeFound();
      removeLost();
    };
  }, [enabled]);

  useEffect(
    () => () => {
      void stopNearbyDiscovery().catch(() => {});
    },
    [],
  );

  useEffect(() => {
    if (!enabled) return;

    const interval = setInterval(() => {
      const cutoff = Date.now() - STALE_UNREADY_PEER_MS;
      setDevices((current) =>
        current.filter(
          (device) =>
            device.isTransferReady ||
            device.connection === "local-network" ||
            device.lastSeenAt >= cutoff,
        ),
      );
      void refreshDevices();
    }, AUTO_REFRESH_MS);

    return () => clearInterval(interval);
  }, [enabled, refreshDevices]);

  return {
    devices,
    lastRefreshAt,
    discoveryProblem,
    reportDiscoveryProblem,
    statusMessage: enabled
      ? (discoveryProblem ??
        discoveryMessage(
          networkType,
          devices.length,
          devices.filter((device) => device.isTransferReady).length,
        ))
      : "Open CrossBeam on the other device.",
    refreshDevices,
  };
};
