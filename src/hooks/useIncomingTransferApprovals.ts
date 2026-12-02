import { Platform } from "react-native";
import { isActiveTransfer } from "@/utils/transferProgress";
import { useCallback, useEffect, useRef, useState } from "react";

import { nativeCrossBeam } from "@/native/crossbeamNative";
import { notificationService } from "@/services/notificationService";
import {
  IncomingApprovalRequest,
  platformFeatureService,
} from "@/services/platformFeatureService";
import { haptics } from "@/services/haptics";
import { getTrustedDevices } from "@/store/database";
import { Device } from "@/types/domain";
import { useAppStore } from "@/store/appStore";

type ApprovalAction = "accepted" | "rejected" | "trusted";

export const useIncomingTransferApprovals = (knownDevices: Device[] = []) => {
  const [approvals, setApprovals] = useState<IncomingApprovalRequest[]>([]);
  const [activeApproval, setActiveApproval] =
    useState<IncomingApprovalRequest | null>(null);
  const enableNotifications = useAppStore((state) => state.enableNotifications);
  const autoTransfer = useAppStore((state) => state.autoTransfer);
  const respondingRef = useRef<Set<string>>(new Set());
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
        knownDevices.find((device) => device.id === peerId) ??
        knownDevices.find((device) => device.name === peerName);
      return {
        id: known?.id ?? peerId,
        name: known?.name ?? peerName,
        platform: known?.platform ?? "android",
        connection: known?.connection ?? "local-network",
        lastSeenAt: Date.now(),
        isTrusted: known?.isTrusted ?? false,
      };
    },
    [knownDevices],
  );

  const respondToTransfer = useCallback(
    async (
      approval: IncomingApprovalRequest,
      action: ApprovalAction,
      options?: { silent?: boolean },
    ) => {
      if (respondingRef.current.has(approval.transferId)) return;
      respondingRef.current.add(approval.transferId);

      try {
        const accepted = action !== "rejected";
        await nativeCrossBeam.respondToIncomingTransfer(
          approval.transferId,
          accepted,
        );
        const updated = await platformFeatureService.updateApproval(
          approval.id,
          action,
        );
        setApprovals(
          updated.filter(
            (item) =>
              item.status !== "pending" ||
              nativeRequests.current.has(item.transferId),
          ),
        );
        setActiveApproval((current) =>
          current?.id === approval.id ? null : current,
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
      } finally {
        respondingRef.current.delete(approval.transferId);
      }
    },
    [],
  );

  const handleApprovalAction = useCallback(
    async (id: string, action: ApprovalAction) => {
      const approval =
        approvals.find((item) => item.id === id) ??
        (activeApproval?.id === id ? activeApproval : null);
      if (!approval) return;
      await respondToTransfer(approval, action);
    },
    [activeApproval, approvals, respondToTransfer],
  );

  useEffect(() => {
    void refreshApprovals();
    if (!Platform.isTV)
      void notificationService.requestPermissions().catch(() => {});
  }, [refreshApprovals]);

  useEffect(() => {
    const removeRequestListener =
      nativeCrossBeam.addIncomingTransferRequestListener(async (request) => {
        const fromDevice = resolveDevice(request.peerId, request.peerName);
        const pending = platformFeatureService
          .getFreeDiskBytes()
          .then((freeDiskBytes) =>
            platformFeatureService.queueApproval({
              transferId: request.transferId,
              fromDevice,
              fileNames: request.fileNames,
              sizeBytes: request.sizeBytes,
              storageOk:
                freeDiskBytes <= 0 || freeDiskBytes > request.sizeBytes,
            }),
          );
        nativeRequests.current.set(request.transferId, pending);
        const approval = await pending;
        if (!nativeRequests.current.has(request.transferId)) return;
        await refreshApprovals();

        const trustedDevices = await getTrustedDevices();
        // Never trust by display name, IP address, or merely because another
        // trusted device exists. Auto-accept is restricted to a stable device
        // key that exactly matches a persisted record. Incoming socket peers do
        // not currently carry an authenticated device key, so they continue to
        // require explicit approval until secure pairing is implemented.
        const isTrusted =
          autoTransfer &&
          Boolean(fromDevice.deviceKey) &&
          trustedDevices.some(
            (device) =>
              device.deviceKey === fromDevice.deviceKey &&
              device.id === fromDevice.id,
          );

        if (isTrusted) {
          await respondToTransfer(approval, "accepted", { silent: true });
          return;
        }

        if (!nativeRequests.current.has(request.transferId)) return;
        setActiveApproval(approval);
        await haptics.warning();
        if (Platform.isTV && useAppStore.getState().tvIncomingSound) {
          void nativeCrossBeam.playIncomingTransferSound().catch((error) => console.warn("[Approvals] TV sound unavailable", error));
        }
        if (enableNotifications) {
          await notificationService.showIncomingTransferRequest(approval);
        }
      });

    const removeProgressListener = nativeCrossBeam.addTransferProgressListener(
      (event) => {
        const pending = nativeRequests.current.get(event.transferId);
        const accepted =
          Platform.OS === "android" && event.status === "in-progress";
        if (!pending || (!accepted && isActiveTransfer(event.status))) return;
        nativeRequests.current.delete(event.transferId);
        if (respondingRef.current.has(event.transferId)) return;
        void pending
          .then(async (approval) => {
            setActiveApproval((current) =>
              current?.id === approval.id ? null : current,
            );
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
          setActiveApproval(approval);
        }
      },
    );

    return () => {
      removeRequestListener();
      removeProgressListener();
      removeNotificationListener?.();
    };
  }, [
    autoTransfer,
    enableNotifications,
    refreshApprovals,
    resolveDevice,
    respondToTransfer,
  ]);

  return {
    approvals,
    activeApproval,
    setActiveApproval,
    handleApprovalAction,
    refreshApprovals,
  };
};
