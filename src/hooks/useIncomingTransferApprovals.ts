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
import { generateId } from "@/utils/helpers";
import { Device } from "@/types/domain";
import { useAppStore } from "@/store/appStore";

type ApprovalAction = "accepted" | "rejected" | "trusted";

export const useIncomingTransferApprovals = (knownDevices: Device[] = []) => {
  const [approvals, setApprovals] = useState<IncomingApprovalRequest[]>([]);
  const [activeApproval, setActiveApproval] =
    useState<IncomingApprovalRequest | null>(null);
  const knownDevicesRef = useRef(knownDevices);
  knownDevicesRef.current = knownDevices;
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
      if (respondingRef.current.has(approval.transferId)) return;
      respondingRef.current.add(approval.transferId);

      try {
        const persistence = nativeRequests.current.get(approval.transferId);
        const accepted = action !== "rejected";
        await nativeCrossBeam.respondToIncomingTransfer(
          approval.transferId,
          accepted,
        );
        setActiveApproval((current) => current?.transferId === approval.transferId ? null : current);
        const storedApproval = await persistence;
        const updated = await platformFeatureService.updateApproval(
          storedApproval?.id ?? approval.id,
          action,
        );
        nativeRequests.current.delete(approval.transferId);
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
        if (nativeRequests.current.has(request.transferId)) return;
        console.info("[Approvals] Incoming request", request.transferId);
        // Socket peer identity is not authenticated. Always require explicit
        // approval; do not infer trust from a matching name or IP address.
        const fromDevice = resolveDevice(request.peerId, request.peerName);
        const approval: IncomingApprovalRequest = {
          id: generateId(),
          transferId: request.transferId,
          fromDevice,
          fileNames: request.fileNames,
          sizeBytes: request.sizeBytes,
          requestedAt: request.requestedAt,
          status: "pending",
        };
        const pending = platformFeatureService.queueApproval({
          transferId: approval.transferId,
          fromDevice,
          fileNames: approval.fileNames,
          sizeBytes: approval.sizeBytes,
        }, approval.id).catch((error) => {
          console.warn("[Approvals] Could not persist request", error);
          return approval;
        });
        nativeRequests.current.set(request.transferId, pending);
        setActiveApproval(approval);
        setApprovals((current) => [approval, ...current.filter((item) => item.transferId !== request.transferId)]);
        void haptics.warning();
        if (Platform.isTV && useAppStore.getState().tvIncomingSound) {
          void nativeCrossBeam.playIncomingTransferSound().catch((error) => console.warn("[Approvals] TV sound unavailable", error));
        }
        // Storage and notifications must never gate the receiver dialog.
        void platformFeatureService.getFreeDiskBytes().then((freeDiskBytes) => {
          const storageOk = freeDiskBytes <= 0 || freeDiskBytes > request.sizeBytes;
          setActiveApproval((current) => current?.transferId === request.transferId ? { ...current, storageOk } : current);
        }).catch(() => {});
        void pending.then(async (stored) => {
          if (!nativeRequests.current.has(request.transferId) || respondingRef.current.has(request.transferId)) return;
          if (useAppStore.getState().enableNotifications && !Platform.isTV) {
            await notificationService.showIncomingTransferRequest(stored);
          }
        }).catch((error) => console.warn("[Approvals] Notification unavailable", error));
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
              current?.transferId === approval.transferId ? null : current,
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
