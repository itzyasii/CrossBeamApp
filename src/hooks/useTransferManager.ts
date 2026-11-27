import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as Network from "expo-network";

import { nativeCrossBeam } from "@/native/crossbeamNative";
import { SelectedFile, TransferJob, Device } from "@/types/domain";
import {
  deleteTransferHistory,
  clearTransferHistory,
  getTransferHistory,
  saveTransferHistory,
} from "@/store/database";
import { chunkedTransferService } from "@/services/chunkedTransferService";
import { useAppStore } from "@/store";
import { friendlyErrorMessage } from "@/utils/userMessage";
import { applyTransferProgress, isActiveTransfer } from "@/utils/transferProgress";

export const useTransferManager = (knownDevices: Device[] = [], loadStoredHistory = true) => {
  const [transfers, setTransfers] = useState<TransferJob[]>([]);
  const jobs = useRef(new Map<string, TransferJob>()).current;
  const historyWrites = useRef(Promise.resolve());
  const publishJobs = () => setTransfers(
    Array.from(jobs.values()).sort((a, b) => b.startedAt - a.startedAt),
  );
  const saveJobs = (updates: TransferJob[], deletedId?: string) => {
    historyWrites.current = historyWrites.current.then(async () => {
      for (const job of updates) await saveTransferHistory(job);
      if (deletedId) await deleteTransferHistory(deletedId);
    });
    return historyWrites.current;
  };
  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [transferStatus, setTransferStatus] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const isSendingRef = useRef(false);
  const enableMeteredNetworks = useAppStore((state) => state.enableMeteredNetworks);
  const knownDevicesRef = useRef(knownDevices);
  const historyLoaded = useRef(false);
  useEffect(() => {
    knownDevicesRef.current = knownDevices;
  }, [knownDevices]);

  useEffect(() => {
    if (!loadStoredHistory || historyLoaded.current) return;
    let mounted = true;
    void getTransferHistory().then((history) => {
      if (!mounted) return;
      historyLoaded.current = true;
      const interrupted: TransferJob[] = [];
      for (const job of history) {
        if (jobs.has(job.id)) continue;
        if (isActiveTransfer(job.status)) {
          const restored: TransferJob = {
            ...job,
            status: "failed",
            retryable: Boolean(job.peerId && job.sourceFiles?.length),
            errorMessage: "This stopped when CrossBeam closed. Tap Retry to send it again.",
            updatedAt: Date.now(),
          };
          interrupted.push(restored);
          jobs.set(job.id, restored);
        } else {
          jobs.set(job.id, job);
        }
      }
      publishJobs();
      void saveJobs(interrupted);
    });
    return () => {
      mounted = false;
    };
  }, [loadStoredHistory]);

  useEffect(() => {
    void nativeCrossBeam.cleanupPartialTransfers(7 * 24 * 60 * 60 * 1000).catch(() => {});
  }, []);

  useEffect(() => {
    const dirty = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = () => {
      clearTimeout(timer);
      timer = undefined;
      const updates = Array.from(dirty, (id) => jobs.get(id)).filter(
        (job): job is TransferJob => Boolean(job),
      );
      dirty.clear();
      if (!updates.length) return;
      publishJobs();
      void saveJobs(updates);
    };
    const remove = nativeCrossBeam.addTransferProgressListener((event) => {
      const existing = jobs.get(event.transferId);
      const peerName = knownDevicesRef.current.find((device) => device.id === event.peerId)?.name ?? event.peerId;
      const updated = applyTransferProgress(existing, event, peerName, Date.now());
      if (updated === existing) return;
      jobs.set(updated.id, updated);
      dirty.add(updated.id);
      if (!isActiveTransfer(updated.status) || event.savedFilePath || updated.phase !== existing?.phase) flush();
      else timer ??= setTimeout(flush, 250);
    });
    return () => {
      clearTimeout(timer);
      remove();
      void saveJobs(Array.from(dirty, (id) => jobs.get(id)).filter(
        (job): job is TransferJob => Boolean(job),
      ));
    };
  }, []);

  const pickFiles = async () => {
    setTransferError(null);
    setTransferStatus(null);

    if (Platform.isTV) {
      setTransferError(
        "Choose files on your phone, then send them to this TV.",
      );
      return false;
    }

    let result: DocumentPicker.DocumentPickerResult;
    try {
      result = await DocumentPicker.getDocumentAsync({
        multiple: true,
        copyToCacheDirectory: true,
      });
    } catch (error) {
      setTransferError(friendlyErrorMessage(error, "file"));
      return false;
    }

    if (result.canceled || !result.assets.length) return false;

    setSelectedFiles(
      result.assets.map((asset) => ({
        id: `${asset.uri}-${asset.name}`,
        name: asset.name,
        sizeBytes: asset.size ?? 0,
        mimeType: asset.mimeType,
        uri: asset.uri,
      })),
    );
    return true;
  };

  const addSelectedFiles = (files: SelectedFile[]) => {
    setSelectedFiles((current) => [
      ...current,
      ...files.filter((f) => !current.some((c) => c.id === f.id)),
    ]);
    setTransferError(null);
    setTransferStatus(null);
  };

  const clearSelectedFiles = () => {
    setSelectedFiles([]);
    setTransferError(null);
    setTransferStatus(null);
  };

  const sendFileSet = async (
    files: SelectedFile[],
    targetDeviceId: string,
    targetDeviceName: string,
    retryJob?: TransferJob,
  ) => {
    if (isSendingRef.current || Array.from(jobs.values()).some(
      (job) => job.fromDeviceName === "This Device" && isActiveTransfer(job.status),
    )) {
      setTransferError("A file transfer is already being sent.");
      return;
    }

    isSendingRef.current = true;
    setIsSending(true);
    setTransferError(null);

    const updateRetryFailure = async (message: string) => {
      setTransferError(message);
      setTransferStatus(null);
      if (!retryJob) return;

      const failedJob: TransferJob = {
        ...retryJob,
        status: "blocked",
        retryable: true,
        errorMessage: message,
        updatedAt: Date.now(),
      };
      jobs.set(failedJob.id, failedJob);
      publishJobs();
      await saveJobs([failedJob]);
    };

    let activeJob: TransferJob | undefined;
    try {
      const storedIdentity = targetDeviceId.startsWith("peer-")
        ? targetDeviceId.slice(5)
        : targetDeviceId;
      let target = knownDevicesRef.current.find((device) => {
        const deviceIdentity = device.deviceKey ?? device.id;
        const normalizedIdentity = deviceIdentity.startsWith("peer-")
          ? deviceIdentity.slice(5)
          : deviceIdentity;
        return (
          device.id === targetDeviceId ||
          device.deviceKey === targetDeviceId ||
          device.id === storedIdentity ||
          device.deviceKey === storedIdentity ||
          normalizedIdentity === storedIdentity
        );
      });

      if (!target || target.availability === "unavailable") {
        await updateRetryFailure(
          `${targetDeviceName} isn't nearby right now. Open CrossBeam on that device, then find it and try again.`,
        );
        return;
      }

      let resolvedTargetId = target.id;
      if (!target.isTransferReady) {
        const canReconnectDirectly =
          target.connection === "wifi-direct" ||
          Boolean(target.wifiDirectAddress) ||
          target.availableConnections?.includes("wifi-direct");

        if (!canReconnectDirectly) {
          await updateRetryFailure(
            `${targetDeviceName} is nearby but isn't ready yet. Keep CrossBeam open on both devices, then try again.`,
          );
          return;
        }

        setTransferStatus(`Connecting to ${targetDeviceName}…`);
        try {
          const connected = await nativeCrossBeam.connectToWifiDirectPeer(target.id);
          if (!connected.isTransferReady) {
            throw new Error("DEVICE_NOT_READY");
          }
          target = connected;
          resolvedTargetId = connected.id;
        } catch {
          await updateRetryFailure(
            `Couldn't reconnect to ${targetDeviceName}. Keep both devices nearby, make sure Wi-Fi is on, then try again.`,
          );
          return;
        }
      }

      if (target.connection !== "wifi-direct" && !enableMeteredNetworks) {
        const metered = await nativeCrossBeam.isTransferRouteMetered(resolvedTargetId);
        const network = metered === undefined ? await Network.getNetworkStateAsync() : undefined;
        if (metered === true || (network && network.type !== Network.NetworkStateType.WIFI &&
          network.type !== Network.NetworkStateType.ETHERNET)) {
          await updateRetryFailure(
            "This network is limited. Allow limited networks in Settings, or connect to Wi-Fi.",
          );
          return;
        }
      }

      const inProgressLabel =
        files.length > 1
          ? `Sending ${files.length} files to ${targetDeviceName}`
          : `Sending ${files[0]?.name || "file"} to ${targetDeviceName}`;

      setTransferStatus(inProgressLabel);

      const now = Date.now();
      const sourcePaths = files.map((file) => file.uri);
      const baseJob: TransferJob = {
        id: `crossbeam-${now}-${Math.random().toString(36).slice(2)}`,
        fileNames: files.map((file) => file.name),
        fileName: files[0]?.name,
        sizeBytes: files.reduce((sum, file) => sum + file.sizeBytes, 0),
        progress: 0,
        bytesTransferred: 0,
        totalBytes: files.reduce((sum, file) => sum + file.sizeBytes, 0),
        status: "queued",
        fromDeviceName: "This Device",
        toDeviceName: targetDeviceName,
        encrypted: false,
        startedAt: now,
        updatedAt: now,
        localFilePaths: sourcePaths,
        mimeType: files[0]?.mimeType,
        peerId: resolvedTargetId,
        sourceFiles: files,
        fileResults: files.map((file) => ({
          name: file.name,
          mimeType: file.mimeType,
          sizeBytes: file.sizeBytes,
          integrityVerified: false,
          status: "pending",
        })),
        retryable: true,
      };
      activeJob = baseJob;

      const partialAttempt = retryJob && files.length < (retryJob.sourceFiles?.length ?? 0)
        ? { ...retryJob, retryable: false }
        : undefined;
      jobs.set(baseJob.id, baseJob);
      if (partialAttempt) jobs.set(partialAttempt.id, partialAttempt);
      else if (retryJob) jobs.delete(retryJob.id);
      publishJobs();
      await saveJobs(partialAttempt ? [baseJob, partialAttempt] : [baseJob], partialAttempt ? undefined : retryJob?.id);

      const result = await nativeCrossBeam.sendFiles({
        peerId: resolvedTargetId,
        transferId: Platform.OS === "android" ? baseJob.id : undefined,
        files: files.map((file) => ({
          id: file.id,
          name: file.name,
          uri: file.uri,
          sizeBytes: file.sizeBytes,
          mimeType: file.mimeType,
        })),
      });
      if (result.transferId !== baseJob.id) {
        const earlyProgress = jobs.get(result.transferId);
        const nativeJob: TransferJob = earlyProgress
          ? { ...baseJob, ...earlyProgress, fromDeviceName: baseJob.fromDeviceName,
              toDeviceName: baseJob.toDeviceName, peerId: baseJob.peerId,
              retryable: !isActiveTransfer(earlyProgress.status) && earlyProgress.status !== "completed" }
          : { ...baseJob, id: result.transferId, status: "in-progress" };
        jobs.delete(baseJob.id);
        jobs.set(nativeJob.id, nativeJob);
        publishJobs();
        await saveJobs([nativeJob], baseJob.id);
      }
      setTransferError(null);
    } catch (error) {
      const message = friendlyErrorMessage(error);
      setTransferError(message);
      setTransferStatus(null);
      const currentJob = activeJob ?? retryJob;
      if (currentJob) {
        const failedJob: TransferJob = {
          ...currentJob,
          status: "blocked",
          retryable: true,
          updatedAt: Date.now(),
          errorMessage: message,
        };
        jobs.set(failedJob.id, failedJob);
        publishJobs();
        await saveJobs([failedJob]);
      }
    } finally {
      isSendingRef.current = false;
      setIsSending(false);
    }
  };

  const reportTransferError = (error: unknown, context: "discovery" | "transfer" = "transfer") => {
    setTransferStatus(null);
    setTransferError(friendlyErrorMessage(error, context));
  };

  const startTransfer = async (
    targetDeviceId: string | null,
    targetDeviceName: string,
  ) => {
    if (selectedFiles.length === 0) {
      setTransferError("Choose at least one file first.");
      return;
    }
    if (!targetDeviceId) {
      setTransferError("Choose a nearby device first.");
      return;
    }
    await sendFileSet(selectedFiles, targetDeviceId, targetDeviceName);
  };

  const retryTransfer = async (id: string) => {
    const job = transfers.find((transfer) => transfer.id === id);
    if (!job?.peerId || !job.sourceFiles?.length) {
      setTransferError("These files are no longer available. Choose them again.");
      return;
    }
    if (Platform.OS === "android" && job.fileResults?.length === job.sourceFiles.length) {
      const outstanding = job.sourceFiles.filter((_, index) => !job.fileResults?.[index]?.integrityVerified);
      if (outstanding.length < job.sourceFiles.length && outstanding.length > 0) {
        await sendFileSet(outstanding, job.peerId, job.toDeviceName, job);
        return;
      }
    }
    await sendFileSet(job.sourceFiles, job.peerId, job.toDeviceName, job);
  };

  const togglePause = async (id: string) => {
    const job = transfers.find((j) => j.id === id);
    if (!job) return;

    try {
      if (job.status === "paused") {
        await chunkedTransferService.resume(id);
      } else {
        await chunkedTransferService.pause(id);
      }
    } catch (error) {
      setTransferError(friendlyErrorMessage(error, "pause"));
    }
  };

  const cancelTransfer = async (id: string) => {
    try {
      await nativeCrossBeam.cancelTransfer(id);
    } catch (error) {
      setTransferError(friendlyErrorMessage(error, "cancel"));
    }
  };

  const clearHistory = () => {
    for (const [id, job] of jobs) {
      if (!isActiveTransfer(job.status)) jobs.delete(id);
    }
    publishJobs();
    historyWrites.current = historyWrites.current.then(async () => {
      await clearTransferHistory();
      for (const job of jobs.values()) await saveTransferHistory(job);
    });
    return historyWrites.current;
  };

  const activeTransferExists = transfers.some((job) => isActiveTransfer(job.status));

  useEffect(() => {
    if (!activeTransferExists && !isSending) setTransferStatus(null);
  }, [activeTransferExists, isSending]);

  return {
    transfers,
    selectedFiles,
    transferError,
    transferStatus,
    isSending,
    pickFiles,
    addSelectedFiles,
    clearSelectedFiles,
    startTransfer,
    togglePause,
    cancelTransfer,
    retryTransfer,
    reportTransferError,
    activeTransferExists,
    clearHistory,
  };
};
