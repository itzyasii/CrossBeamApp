import { Alert, AppState, Platform } from "react-native";
import { isActiveTransfer } from "@/utils/transferProgress";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  nativeCrossBeam,
  type NativeIncomingTransferRequest,
} from "@/native/crossbeamNative";
import { notificationService } from "@/services/notificationService";
import {
  IncomingApprovalRequest,
  platformFeatureService,
} from "@/services/platformFeatureService";
import { haptics } from "@/services/haptics";
import { generateId } from "@/utils/helpers";
import { getTrustedDevices, saveDevice } from "@/store/database";
import { Device } from "@/types/domain";
import { useAppStore } from "@/store/appStore";

type ApprovalAction = "accepted" | "rejected" | "trusted";

export const useIncomingTransferApprovals = (knownDevices: Device[] = []) => {
  const [approvals, setApprovals] = useState<IncomingApprovalRequest[]>([]);
  const [manualQueue, setManualQueue] = useState<IncomingApprovalRequest[]>([]);
  const activeApproval = manualQueue[0] ?? null;
  const dismissApproval = useCallback((transferId: string) => {
    setManualQueue((current) =>
      current.filter((item) => item.transferId !== transferId),
    );
  }, []);
  const enqueueApproval = useCallback((approval: IncomingApprovalRequest) => {
    setManualQueue((current) =>
      current.some((item) => item.transferId === approval.transferId)
        ? current
        : [...current, approval],
    );
  }, []);
  const knownDevicesRef = useRef(knownDevices);
  knownDevicesRef.current = knownDevices;
  const respondingRef = useRef<Set<string>>(new Set());
  const trustOnCompletion = useRef(new Map<string, Device>());
  const nativeRequests = useRef(
    new Map<string, Promise<IncomingApprovalRequest>>(),
  );

  const refreshApprovals = useCallback(async () => {
    const stored = await platformFeatureService.getApprovals();
    setApprovals(
      stored.filter(
        (approval) =>
          approval.status !== "pending" ||
          nativeRequests.current.has(approval.transferId),
      ),
    );
  }, []);

  const resolveDevice = useCallback(
    (peerId: string, peerName: string): Device => {
      const known =
        knownDevicesRef.current.find((device) => device.id === peerId) ??
        knownDevicesRef.current.find((device) => device.name === peerName);
      return {
        id: known?.id ?? peerId,
        name: known?.name ?? peerName,
        platform: known?.platform ?? "android",
        connection: known?.connection ?? "local-network",
        lastSeenAt: Date.now(),
        isTrusted: known?.isTrusted ?? false,
      };
    },
    [],
  );

  const respondToTransfer = useCallback(
    async (
      approval: IncomingApprovalRequest,
      action: ApprovalAction,
      options?: { silent?: boolean },
    ) => {
      if (
        respondingRef.current.has(approval.transferId) ||
        !nativeRequests.current.has(approval.transferId)
      )
        return;
      if (action === "trusted" && !approval.fromDevice.trustedFingerprint)
        return;
      respondingRef.current.add(approval.transferId);

      try {
        const persistence = nativeRequests.current.get(approval.transferId);
        const accepted = action !== "rejected";
        if (action === "trusted")
          trustOnCompletion.current.set(
            approval.transferId,
            approval.fromDevice,
          );
        await nativeCrossBeam.respondToIncomingTransfer(
          approval.transferId,
          accepted,
        );
        dismissApproval(approval.transferId);
        const storedApproval = await persistence;
        const updated = await platformFeatureService.updateApproval(
          storedApproval?.id ?? approval.id,
          action === "trusted" ? "accepted" : action,
        );
        nativeRequests.current.delete(approval.transferId);
        setApprovals(
          updated.filter(
            (item) =>
              item.status !== "pending" ||
              nativeRequests.current.has(item.transferId),
          ),
        );

        await notificationService.dismissIncomingTransferRequest(
          approval.transferId,
        );

        if (!options?.silent) {
          if (action === "rejected") {
            await haptics.error();
          } else {
            await haptics.success();
          }
        }
      } catch (error) {
        trustOnCompletion.current.delete(approval.transferId);
        console.warn("[Approvals] Could not respond", error);
        if (!options?.silent)
          Alert.alert(
            "Could not respond",
            "Try again if the sender is still waiting.",
          );
      } finally {
        respondingRef.current.delete(approval.transferId);
      }
    },
    [dismissApproval],
  );

  const handleApprovalAction = useCallback(
    async (id: string, action: ApprovalAction) => {
      const approval = manualQueue.find((item) => item.id === id);
      if (!approval) return;
      await respondToTransfer(approval, action);
    },
    [manualQueue, respondToTransfer],
  );

  useEffect(() => {
    void refreshApprovals();
    if (!Platform.isTV)
      void notificationService.requestPermissions().catch(() => {});
  }, [refreshApprovals]);

  useEffect(() => {
    const receiveRequest = async (request: NativeIncomingTransferRequest) => {
      if (nativeRequests.current.has(request.transferId)) return;
      console.info("[Approvals] Incoming request", request.transferId);
      // Only native challenge-response verified identities are eligible.
      const verified =
        !!request.verifiedDeviceKey &&
        /^[a-f0-9]{64}$/.test(request.verifiedFingerprint ?? "");
      const fromDevice: Device = verified
        ? {
            id: `peer-${request.verifiedDeviceKey}`,
            deviceKey: request.verifiedDeviceKey,
            trustedFingerprint: request.verifiedFingerprint,
            name: request.peerName,
            platform: request.verifiedPlatform ?? "android",
            connection: "local-network",
            lastSeenAt: Date.now(),
          }
        : resolveDevice(request.peerId, request.peerName);
      const approval: IncomingApprovalRequest = {
        id: generateId(),
        transferId: request.transferId,
        fromDevice,
        fileNames: request.fileNames,
        sizeBytes: request.sizeBytes,
        requestedAt: request.requestedAt,
        status: "pending",
      };
      const pending = platformFeatureService
        .queueApproval(
          {
            transferId: approval.transferId,
            fromDevice,
            fileNames: approval.fileNames,
            sizeBytes: approval.sizeBytes,
          },
          approval.id,
        )
        .catch((error) => {
          console.warn("[Approvals] Could not persist request", error);
          return approval;
        });
      nativeRequests.current.set(request.transferId, pending);
      setApprovals((current) => [
        approval,
        ...current.filter((item) => item.transferId !== request.transferId),
      ]);
      if (verified) {
        const saved = await getTrustedDevices().catch(() => []);
        if (
          !nativeRequests.current.has(request.transferId) ||
          respondingRef.current.has(request.transferId)
        )
          return;
        if (
          saved.some(
            (device) =>
              device.id === fromDevice.id &&
              device.trustedFingerprint === fromDevice.trustedFingerprint,
          )
        ) {
          await respondToTransfer(approval, "accepted", { silent: true });
          return;
        }
      }
      if (!nativeRequests.current.has(request.transferId)) return;
      enqueueApproval(approval);
      void haptics.warning();
      if (Platform.isTV && useAppStore.getState().tvIncomingSound) {
        void nativeCrossBeam
          .playIncomingTransferSound()
          .catch((error) =>
            console.warn("[Approvals] TV sound unavailable", error),
          );
      }
      // Storage and notifications must never gate the receiver dialog.
      void platformFeatureService
        .getFreeDiskBytes()
        .then((freeDiskBytes) => {
          const storageOk =
            freeDiskBytes <= 0 || freeDiskBytes > request.sizeBytes;
          setManualQueue((current) =>
            current.map((item) =>
              item.transferId === request.transferId
                ? { ...item, storageOk }
                : item,
            ),
          );
        })
        .catch(() => {});
      void pending
        .then(async (stored) => {
          if (
            !nativeRequests.current.has(request.transferId) ||
            respondingRef.current.has(request.transferId)
          )
            return;
          if (
            useAppStore.getState().enableNotifications &&
            !Platform.isTV &&
            AppState.currentState !== "active"
          ) {
            await notificationService.showIncomingTransferRequest(stored);
          }
        })
        .catch((error) =>
          console.warn("[Approvals] Notification unavailable", error),
        );
    };
    const removeRequestListener =
      nativeCrossBeam.addIncomingTransferRequestListener(receiveRequest);
    const recoverRequests = async () => {
      if (!Platform.isTV) return;
      const requests = await nativeCrossBeam.getPendingIncomingRequests();
      for (const request of requests) {
        if (await nativeCrossBeam.isIncomingPending(request.transferId))
          await receiveRequest(request);
      }
    };
    void recoverRequests().catch(console.warn);
    const appStateSubscription = AppState.addEventListener(
      "change",
      (state) => {
        if (state === "active") void recoverRequests().catch(console.warn);
      },
    );

    const removeProgressListener = nativeCrossBeam.addTransferProgressListener(
      (event) => {
        const trusted = trustOnCompletion.current.get(event.transferId);
        if (trusted && !isActiveTransfer(event.status)) {
          trustOnCompletion.current.delete(event.transferId);
          if (event.status === "completed") {
            void saveDevice({
              ...trusted,
              isTrusted: true,
              lastSeenAt: Date.now(),
            }).then((saved) => {
              if (!saved)
                Alert.alert(
                  "Device not saved",
                  "The files were received, but future transfers will still require approval.",
                );
            });
          }
        }
        const pending = nativeRequests.current.get(event.transferId);
        const accepted =
          Platform.OS === "android" && event.status === "in-progress";
        if (!pending || (!accepted && isActiveTransfer(event.status))) return;
        nativeRequests.current.delete(event.transferId);
        dismissApproval(event.transferId);
        if (respondingRef.current.has(event.transferId)) return;
        void pending
          .then(async (approval) => {
            await platformFeatureService.updateApproval(
              approval.id,
              accepted ? "accepted" : "rejected",
            );
            await refreshApprovals();
            await notificationService.dismissIncomingTransferRequest(
              event.transferId,
            );
          })
          .catch((error) =>
            console.warn("[Approvals] Failed to finalize request:", error),
          );
      },
    );

    const removeNotificationListener = notificationService.addResponseListener(
      async ({ transferId, approvalId, action }) => {
        const currentApprovals = await platformFeatureService.getApprovals();
        const approval = currentApprovals.find(
          (item) =>
            item.transferId === transferId ||
            (approvalId ? item.id === approvalId : false),
        );

        if (
          !approval ||
          approval.status !== "pending" ||
          !nativeRequests.current.has(approval.transferId)
        )
          return;

        if (action === "accept") {
          await respondToTransfer(approval, "accepted");
        } else if (action === "reject") {
          await respondToTransfer(approval, "rejected");
        } else {
          enqueueApproval(approval);
        }
      },
    );

    return () => {
      appStateSubscription.remove();
      removeRequestListener();
      removeProgressListener();
      removeNotificationListener?.();
    };
  }, [
    refreshApprovals,
    resolveDevice,
    respondToTransfer,
    dismissApproval,
    enqueueApproval,
  ]);

  return {
    approvals,
    activeApproval,
    hasPendingApproval:
      approvals.some((item) => item.status === "pending") ||
      manualQueue.length > 0,
    handleApprovalAction,
    refreshApprovals,
  };
};
