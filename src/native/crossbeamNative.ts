import { Alert, Platform } from "react-native";

import {
  CrossBeamNative,
  CrossBeamNativeEvents,
  NativeChunkProtocol,
  NativePeer,
  NativePairingPayload,
  NativeTransferRequest,
  NativeTransferEvent,
  NativeIncomingTransferRequest,
} from "crossbeam-native";

export {
  CrossBeamNative,
  CrossBeamNativeEvents,
  NativePeer,
  NativePairingPayload,
  NativeTransferRequest,
  NativeTransferEvent,
  NativeChunkProtocol,
  NativeIncomingTransferRequest,
};
import { Device } from "@/types/domain";

const toDevice = (peer: NativePeer): Device => ({
  id: peer.id,
  name: peer.name,
  deviceKey: peer.deviceKey,
  profilePhoto: peer.profilePhoto,
  availability:
    peer.availability ?? (peer.host && peer.port ? "ready" : "discovered"),
  isTransferReady:
    peer.isTransferReady ?? Boolean(peer.host && peer.port && peer.port > 0),
  statusMessage: peer.statusMessage,
  wifiDirectAddress: peer.wifiDirectAddress,
  availableConnections: peer.availableConnections,
  platform:
    peer.platform === "android-tv"
      ? "android-tv"
      : peer.platform === "ios"
        ? "ios"
        : "android",
  connection:
    peer.connection === "multipeer"
      ? "multipeer"
      : peer.connection === "local-network"
        ? "local-network"
        : peer.connection === "ble"
          ? "ble"
          : "wifi-direct",
  lastSeenAt: peer.lastSeenAt,
});

export const nativeCrossBeam = {
  isRuntimeSupported(): boolean {
    return Platform.OS === "android" || Platform.OS === "ios";
  },

  async isAvailable(): Promise<boolean> {
    if (!CrossBeamNative || !this.isRuntimeSupported()) return false;
    try {
      return await CrossBeamNative.isAvailable();
    } catch (error) {
      console.warn("[Native] Availability check failed:", error);
      return false;
    }
  },

  async getCapabilities(): Promise<string[]> {
    if (!CrossBeamNative || !this.isRuntimeSupported()) return [];
    try {
      return await CrossBeamNative.getPlatformCapabilities();
    } catch (error) {
      console.warn("[Native] Capability check failed:", error);
      return [];
    }
  },

  async getChunkProtocol(): Promise<NativeChunkProtocol | null> {
    if (!CrossBeamNative || !this.isRuntimeSupported()) return null;
    try {
      return await CrossBeamNative.getChunkProtocol();
    } catch (error) {
      console.warn("[Native] Chunk protocol check failed:", error);
      return null;
    }
  },

  async getNativeActiveReceiptIds(): Promise<string[]> {
    return (await CrossBeamNative?.getNativeActiveReceiptIds?.()) ?? [];
  },
  async getPendingIncomingRequests(): Promise<NativeIncomingTransferRequest[]> {
    return (await CrossBeamNative?.getPendingIncomingRequests?.()) ?? [];
  },
  async isIncomingPending(id: string): Promise<boolean> {
    return (await CrossBeamNative?.isIncomingPending?.(id)) ?? true;
  },
  async getDeviceLocale(): Promise<string | null> {
    return (await CrossBeamNative?.getDeviceLocale?.()) ?? null;
  },
  async setLanguagePreference(preference: string): Promise<void> {
    await CrossBeamNative?.setLanguagePreference?.(preference);
  },
  async getAlwaysReady(): Promise<{
    enabled: boolean;
    running: boolean;
    startOnBoot?: boolean;
  }> {
    return (
      (await CrossBeamNative?.getAlwaysReady?.()) ?? {
        enabled: false,
        running: false,
      }
    );
  },

  async getTvApprovalOverlay(): Promise<{
    enabled: boolean;
    granted: boolean;
  }> {
    return (
      (await CrossBeamNative?.getTvApprovalOverlay?.()) ?? {
        enabled: false,
        granted: false,
      }
    );
  },
  async setTvApprovalOverlay(enabled: boolean): Promise<void> {
    if (!CrossBeamNative?.setTvApprovalOverlay)
      throw new Error("Requires an updated Android APK.");
    await CrossBeamNative.setTvApprovalOverlay(enabled);
  },
  async setAlwaysReadyBoot(enabled: boolean): Promise<void> {
    if (!CrossBeamNative?.setAlwaysReadyBoot)
      throw new Error("Boot startup requires the updated Android build.");
    await CrossBeamNative.setAlwaysReadyBoot(enabled);
  },

  async setAlwaysReady(enabled: boolean, databasePath: string): Promise<void> {
    if (!CrossBeamNative?.setAlwaysReady)
      throw new Error("Always Ready requires the updated Android build.");
    await CrossBeamNative.setAlwaysReady(enabled, databasePath);
  },

  async startDiscovery(): Promise<void> {
    const nativeModule = CrossBeamNative;
    if (!nativeModule || !this.isRuntimeSupported()) {
      throw new Error(
        "CrossBeam native discovery module is not installed in this runtime.",
      );
    }
    if (Platform.OS === "android" && nativeModule.isWifiEnabled) {
      const wifiEnabled = await nativeModule.isWifiEnabled().catch(() => true);
      if (!wifiEnabled) {
        Alert.alert(
          "Turn on Wi-Fi for direct sharing",
          "CrossBeam uses Wi-Fi Direct to discover nearby phones and Android TVs. Keep Wi-Fi on, but you do not need a router, hotspot or internet connection. Mobile data can stay on.",
          [
            { text: "Not now", style: "cancel" },
            {
              text: "Turn on Wi-Fi",
              onPress: () => {
                void nativeModule
                  .openWifiSettings?.()
                  .catch((error) =>
                    console.warn(
                      "[Native] Could not open Wi-Fi settings:",
                      error,
                    ),
                  );
              },
            },
          ],
        );
      }
    }
    await nativeModule.startDiscovery();
  },

  async stopDiscovery(): Promise<void> {
    if (!CrossBeamNative || !this.isRuntimeSupported()) return;
    await CrossBeamNative.stopDiscovery();
  },

  async getDiscoveredDevices(): Promise<Device[]> {
    if (!CrossBeamNative || !this.isRuntimeSupported()) return [];
    try {
      const peers = await CrossBeamNative.getDiscoveredPeers();
      return peers.map(toDevice);
    } catch (error) {
      console.warn("[Native] Reading discovered devices failed:", error);
      return [];
    }
  },

  async setDeviceProfile(
    name: string,
    photoUri: string | null,
    visible: boolean,
  ): Promise<void> {
    if (!CrossBeamNative?.setDeviceProfile || !this.isRuntimeSupported())
      return;
    await CrossBeamNative.setDeviceProfile(name, photoUri, visible);
  },

  async getPairingPayload(): Promise<NativePairingPayload | null> {
    if (!CrossBeamNative?.getPairingPayload || !this.isRuntimeSupported()) {
      return null;
    }
    try {
      return await CrossBeamNative.getPairingPayload();
    } catch (error) {
      console.warn("[Native] Pairing payload unavailable:", error);
      return null;
    }
  },

  async addQrPeer(payload: NativePairingPayload): Promise<Device> {
    if (!CrossBeamNative?.addQrPeer) {
      throw new Error("QR pairing is unavailable in this build.");
    }
    return toDevice(await CrossBeamNative.addQrPeer(payload));
  },

  async connectToWifiDirectPeer(peerId: string): Promise<Device> {
    if (!CrossBeamNative?.connectToWifiDirectPeer) {
      throw new Error("Wi-Fi Direct connection is unavailable in this build.");
    }
    return toDevice(await CrossBeamNative.connectToWifiDirectPeer(peerId));
  },

  async disconnectWifiDirect(): Promise<void> {
    await CrossBeamNative?.disconnectWifiDirect?.();
  },

  async cleanupPartialTransfers(maxAgeMs: number): Promise<number> {
    return (await CrossBeamNative?.cleanupPartialTransfers?.(maxAgeMs)) ?? 0;
  },

  async sendFiles(
    request: NativeTransferRequest,
  ): Promise<{ transferId: string }> {
    if (!CrossBeamNative || !this.isRuntimeSupported()) {
      throw new Error(
        "CrossBeam native transfer module is not installed in this runtime.",
      );
    }
    return CrossBeamNative.sendFiles(request);
  },

  async openTransferFile(uri: string, mimeType?: string): Promise<void> {
    if (!CrossBeamNative?.openTransferFile)
      throw new Error("File viewer unavailable");
    await CrossBeamNative.openTransferFile(uri, mimeType ?? "");
  },

  async playIncomingTransferSound(): Promise<void> {
    await CrossBeamNative?.playIncomingTransferSound?.();
  },

  async openReceivedDirectory(savedUri: string): Promise<void> {
    if (!CrossBeamNative?.openReceivedDirectory)
      throw new Error("Folder viewer unavailable in this build.");
    await CrossBeamNative.openReceivedDirectory(savedUri);
  },

  async isTransferRouteMetered(peerId: string): Promise<boolean | undefined> {
    return CrossBeamNative?.isTransferRouteMetered?.(peerId);
  },

  async cancelTransfer(transferId: string): Promise<void> {
    if (!CrossBeamNative || !this.isRuntimeSupported()) {
      throw new Error(
        "CrossBeam native transfer module is not installed in this runtime.",
      );
    }
    await CrossBeamNative.cancelTransfer(transferId);
  },

  async pauseTransfer(transferId: string): Promise<void> {
    if (!CrossBeamNative || !this.isRuntimeSupported()) return;
    await CrossBeamNative.pauseTransfer(transferId);
  },

  async resumeTransfer(transferId: string): Promise<void> {
    if (!CrossBeamNative || !this.isRuntimeSupported()) return;
    await CrossBeamNative.resumeTransfer(transferId);
  },

  async respondToIncomingTransfer(
    transferId: string,
    accepted: boolean,
  ): Promise<void> {
    if (!CrossBeamNative || !this.isRuntimeSupported()) return;
    await CrossBeamNative.respondToIncomingTransfer(transferId, accepted);
  },

  async showIncomingNotification(
    transferId: string,
    title: string,
    body: string,
  ): Promise<boolean> {
    if (!CrossBeamNative || !this.isRuntimeSupported()) return false;
    try {
      return (
        (await CrossBeamNative.showIncomingNotification?.(
          transferId,
          title,
          body,
        )) ?? false
      );
    } catch (e) {
      console.warn("[Native] showIncomingNotification failed:", e);
      return false;
    }
  },

  async dismissIncomingNotification(transferId: string): Promise<boolean> {
    if (!CrossBeamNative || !this.isRuntimeSupported()) return false;
    try {
      return (
        (await CrossBeamNative.dismissIncomingNotification?.(transferId)) ??
        false
      );
    } catch (e) {
      console.warn("[Native] dismissIncomingNotification failed:", e);
      return false;
    }
  },

  async startForegroundService(): Promise<boolean> {
    if (!CrossBeamNative || !this.isRuntimeSupported()) return false;
    try {
      return (await CrossBeamNative.startForegroundService?.()) ?? false;
    } catch (e) {
      console.warn("[Native] startForegroundService failed:", e);
      return false;
    }
  },

  async stopForegroundService(): Promise<boolean> {
    if (!CrossBeamNative || !this.isRuntimeSupported()) return false;
    try {
      return (await CrossBeamNative.stopForegroundService?.()) ?? false;
    } catch (e) {
      console.warn("[Native] stopForegroundService failed:", e);
      return false;
    }
  },

  addIncomingTransferRequestListener(
    listener: (request: NativeIncomingTransferRequest) => void,
  ): () => void {
    const subscription = CrossBeamNativeEvents?.addListener(
      "onIncomingTransferRequest",
      listener,
    );
    return () => subscription?.remove();
  },

  addPeerFoundListener(listener: (device: Device) => void): () => void {
    const subscription = CrossBeamNativeEvents?.addListener(
      "onPeerFound",
      (peer: NativePeer) => {
        listener(toDevice(peer));
      },
    );
    return () => subscription?.remove();
  },

  addPeerLostListener(listener: (id: string) => void): () => void {
    const subscription = CrossBeamNativeEvents?.addListener(
      "onPeerLost",
      (event: { id: string }) => {
        listener(event.id);
      },
    );
    return () => subscription?.remove();
  },

  addTransferProgressListener(
    listener: (event: NativeTransferEvent) => void,
  ): () => void {
    const subscription = CrossBeamNativeEvents?.addListener(
      "onTransferProgress",
      listener,
    );
    return () => subscription?.remove();
  },
};
