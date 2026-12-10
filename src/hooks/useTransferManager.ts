import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as Network from "expo-network";

import { nativeCrossBeam } from "@/native/crossbeamNative";
import { SelectedFile, TransferJob, Device } from "@/types/domain";
import {
  clearTransferHistory,
  getActiveTransferHistory,
  getTransferHistoryPage,
  saveTransferHistoryBatch,
  type HistoryCursor,
} from "@/store/database";
import { cleanExpiredClipboardCache } from "@/services/cacheMaintenance";
import { chunkedTransferService } from "@/services/chunkedTransferService";
import { haptics } from "@/services/haptics";
import { useAppStore } from "@/store";
import { friendlyErrorMessage } from "@/utils/userMessage";
import {
  applyTransferProgress,
  isActiveTransfer,
} from "@/utils/transferProgress";

export const useTransferManager = (
  knownDevices: Device[] = [],
  loadStoredHistory = true,
  onIncomingTransferStarted?: () => void,
) => {
  const [transfers, setTransfers] = useState<TransferJob[]>([]);
  const jobs = useRef(new Map<string, TransferJob>()).current;
  const historyWrites = useRef(Promise.resolve());
  const nativeOwned = useRef(new Set<string>()).current;
  const publishJobs = useCallback(() => {
    setTransfers(
      Array.from(jobs.values()).sort((a, b) => b.startedAt - a.startedAt),
    );
  }, [jobs]);
  const saveJobs = useCallback(
    (updates: TransferJob[], deletedId?: string) => {
      const write = historyWrites.current.then(() =>
        saveTransferHistoryBatch(
          updates.filter((job) => !nativeOwned.has(job.id)),
          deletedId,
        ),
      );
      historyWrites.current = write.catch((error) =>
        console.error("[History] Batch write failed:", error),
      );
      return write.catch(() => {});
    },
    [nativeOwned],
  );
  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const selectedFilesRef = useRef(selectedFiles);
  selectedFilesRef.current = selectedFiles;
  const [transferError, setTransferError] = useState<string | null>(null);
  const [transferStatus, setTransferStatus] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const isSendingRef = useRef(false);
  const enableMeteredNetworks = useAppStore(
    (state) => state.enableMeteredNetworks,
  );
  const knownDevicesRef = useRef(knownDevices);
  const onIncomingTransferStartedRef = useRef(onIncomingTransferStarted);
  const historyLoaded = useRef(false);
  const historyCursor = useRef<HistoryCursor | null>(null);
  const historyGeneration = useRef(0);
  const pageInFlight = useRef(false);
  const [hasMoreHistory, setHasMoreHistory] = useState(false);
  const [loadingHistoryPage, setLoadingHistoryPage] = useState(false);
  const loadMoreHistory = useCallback(async () => {
    if (!historyCursor.current || pageInFlight.current) return;
    const generation = historyGeneration.current;
    pageInFlight.current = true;
    setLoadingHistoryPage(true);
    try {
      const page = await getTransferHistoryPage(historyCursor.current);
      if (generation !== historyGeneration.current) return;
      for (const job of page.rows) if (!jobs.has(job.id)) jobs.set(job.id, job);
      historyCursor.current = page.next;
      setHasMoreHistory(Boolean(page.next));
      publishJobs();
    } catch (error) {
      console.warn("[History] Page load failed:", error);
      setHasMoreHistory(false);
    } finally {
      pageInFlight.current = false;
      setLoadingHistoryPage(false);
    }
  }, [jobs, publishJobs]);
  useEffect(() => {
    knownDevicesRef.current = knownDevices;
  }, [knownDevices]);
  useEffect(() => {
    onIncomingTransferStartedRef.current = onIncomingTransferStarted;
  }, [onIncomingTransferStarted]);

  useEffect(() => {
    if (!loadStoredHistory || historyLoaded.current) return;
    let mounted = true;
    const generation = historyGeneration.current;
    void Promise.all([
      getTransferHistoryPage(),
      getActiveTransferHistory(),
      nativeCrossBeam.getNativeActiveReceiptIds(),
    ])
      .then(([page, active, activeIds]) => {
        if (!mounted || generation !== historyGeneration.current) return;
        historyLoaded.current = true;
        historyCursor.current = page.next;
        setHasMoreHistory(Boolean(page.next));
        const history = [
          ...new Map(
            [...page.rows, ...active].map((job) => [job.id, job]),
          ).values(),
        ];
        const interrupted: TransferJob[] = [];
        for (const job of history) {
          if (jobs.has(job.id)) continue;
          if (activeIds.includes(job.id)) {
            nativeOwned.add(job.id);
            jobs.set(job.id, job);
          } else if (isActiveTransfer(job.status)) {
            const restored: TransferJob = {
              ...job,
              status: "failed",
              retryable: Boolean(job.peerId && job.sourceFiles?.length),
              errorMessage: "Transfer interrupted. Tap Retry.",
              updatedAt: Date.now(),
            };
            interrupted.push(restored);
            jobs.set(job.id, restored);
          } else {
            jobs.set(job.id, job);
          }
        }
        publishJobs();
        void saveJobs(interrupted).catch(() => {});
      })
      .catch((error) => console.warn("[History] Initial load failed:", error));
    return () => {
      mounted = false;
    };
  }, [loadStoredHistory]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (AppState.currentState !== "active" || isSendingRef.current) return;
      void nativeCrossBeam
        .cleanupPartialTransfers(7 * 24 * 60 * 60 * 1000)
        .catch(() => {});
      void cleanExpiredClipboardCache(() => [
        ...selectedFilesRef.current.map((file) => file.uri),
        ...Array.from(jobs.values()).flatMap((job) => [
          ...(job.localFilePaths ?? []),
          ...(job.savedFilePaths ?? []),
          ...(job.sourceFiles ?? []).map((file) => file.uri),
          ...(job.fileResults ?? []).flatMap((file) =>
            file.savedUri ? [file.savedUri] : [],
          ),
        ]),
      ]).catch((error) => console.warn("[Cache] Maintenance skipped:", error));
    }, 15000);
    return () => clearTimeout(timer);
  }, [jobs]);

  useEffect(() => {
    const dirty = new Set<string>();
    const incomingNames = new Map<string, string>();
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
      void saveJobs(updates).catch(() => {});
    };
    const removeIncoming = nativeCrossBeam.addIncomingTransferRequestListener(
      ({ transferId, peerName }) => {
        incomingNames.set(transferId, peerName);
      },
    );
    const removeProgress = nativeCrossBeam.addTransferProgressListener(
      (event) => {
        if (event.nativePersisted) nativeOwned.add(event.transferId);
        else nativeOwned.delete(event.transferId);
        const existing = jobs.get(event.transferId);
        const peerName =
          event.peerName ??
          incomingNames.get(event.transferId) ??
          knownDevicesRef.current.find((device) => device.id === event.peerId)
            ?.name ??
          event.peerId;
        if (!isActiveTransfer(event.status))
          incomingNames.delete(event.transferId);
        const updated = applyTransferProgress(
          existing,
          event,
          peerName,
          Date.now(),
        );
        if (updated === existing) return;
        jobs.set(updated.id, updated);
        dirty.add(updated.id);
        if (AppState.currentState === "active") {
          if (updated.status === "completed") void haptics.success();
          if (updated.status === "failed") void haptics.error();
        }
        if (
          incomingNames.has(event.transferId) &&
          event.status === "in-progress" &&
          (!existing || existing.status === "queued")
        ) {
          onIncomingTransferStartedRef.current?.();
        }
        if (
          !isActiveTransfer(updated.status) ||
          event.savedFilePath ||
          updated.phase !== existing?.phase
        )
          flush();
        else timer ??= setTimeout(flush, 250);
      },
    );
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active" || !Platform.isTV) return;
      void getTransferHistoryPage()
        .then(({ rows: history }) => {
          for (const job of history) {
            const existing = jobs.get(job.id);
            if (
              !existing ||
              (nativeOwned.has(job.id) && job.updatedAt > existing.updatedAt)
            )
              jobs.set(job.id, job);
          }
          publishJobs();
        })
        .catch((error) =>
          console.warn("[History] Resume refresh failed:", error),
        );
    });
    return () => {
      subscription.remove();
      clearTimeout(timer);
      removeIncoming();
      removeProgress();
      void saveJobs(
        Array.from(dirty, (id) => jobs.get(id)).filter(
          (job): job is TransferJob => Boolean(job),
        ),
      ).catch(() => {});
    };
  }, []);

  const pickFiles = useCallback(async () => {
    setTransferError(null);
    setTransferStatus(null);

    if (Platform.isTV) {
      setTransferError("Choose files on your phone.");
      return null;
    }

    let result: DocumentPicker.DocumentPickerResult;
    try {
      result = await DocumentPicker.getDocumentAsync({
        multiple: true,
        copyToCacheDirectory: true,
      });
    } catch (error) {
      setTransferError(friendlyErrorMessage(error, "file"));
      return null;
    }

    if (result.canceled || !result.assets.length) return null;

    const files = result.assets.map((asset) => ({
      id: `${asset.uri}-${asset.name}`,
      name: asset.name,
      sizeBytes: asset.size ?? 0,
      mimeType: asset.mimeType,
      uri: asset.uri,
    }));
    setSelectedFiles(files);
    return files;
  }, []);

  const addSelectedFiles = useCallback((files: SelectedFile[]) => {
    setSelectedFiles((current) => [
      ...current,
      ...files.filter((f) => !current.some((c) => c.id === f.id)),
    ]);
    setTransferError(null);
    setTransferStatus(null);
  }, []);

  const clearSelectedFiles = useCallback(() => {
    setSelectedFiles([]);
    setTransferError(null);
    setTransferStatus(null);
  }, []);

  const sendFileSet = useCallback(
    async (
      files: SelectedFile[],
      targetDeviceId: string,
      targetDeviceName: string,
      retryJob?: TransferJob,
      requestedDevice?: Device,
      onQueued?: () => void,
    ) => {
      if (
        isSendingRef.current ||
        Array.from(jobs.values()).some(
          (job) =>
            job.fromDeviceName === "This Device" &&
            isActiveTransfer(job.status),
        )
      ) {
        setTransferError("A transfer is already running.");
        return;
      }

      isSendingRef.current = true;
      setIsSending(true);
      setTransferError(null);

      // Consume only this submitted draft, not files selected during the transfer.
      // Failed native jobs retain their source files in History for Retry.
      if (!retryJob) {
        const submitted = new Set(files.map((file) => file.id));
        setSelectedFiles((current) =>
          current.filter((file) => !submitted.has(file.id)),
        );
      }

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
        const knownTarget = knownDevicesRef.current.find((device) => {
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
        const target = knownTarget?.isTransferReady
          ? knownTarget
          : (requestedDevice ?? knownTarget);

        const canReconnectDirectly =
          target?.connection === "wifi-direct" ||
          Boolean(target?.wifiDirectAddress) ||
          Boolean(target?.availableConnections?.includes("wifi-direct"));

        if (
          !target ||
          (target.availability === "unavailable" && !canReconnectDirectly)
        ) {
          await updateRetryFailure("Open CrossBeam on the other device.");
          return;
        }

        const resolvedTargetId = target.id;
        if (!target.isTransferReady && !canReconnectDirectly) {
          await updateRetryFailure("Keep CrossBeam open on both devices.");
          return;
        }

        let preferWifiDirect =
          target.connection === "wifi-direct" || !target.isTransferReady;
        if (!preferWifiDirect && !enableMeteredNetworks) {
          const metered =
            await nativeCrossBeam.isTransferRouteMetered(resolvedTargetId);
          const network =
            metered === undefined
              ? await Network.getNetworkStateAsync()
              : undefined;
          if (
            metered === true ||
            (network &&
              network.type !== Network.NetworkStateType.WIFI &&
              network.type !== Network.NetworkStateType.ETHERNET)
          ) {
            if (!canReconnectDirectly) {
              await updateRetryFailure("Use Wi-Fi or allow limited networks.");
              return;
            }
            preferWifiDirect = true;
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

        const partialAttempt =
          retryJob && files.length < (retryJob.sourceFiles?.length ?? 0)
            ? { ...retryJob, retryable: false }
            : undefined;
        jobs.set(baseJob.id, baseJob);
        if (partialAttempt) jobs.set(partialAttempt.id, partialAttempt);
        else if (retryJob) jobs.delete(retryJob.id);
        publishJobs();
        onQueued?.();
        await saveJobs(
          partialAttempt ? [baseJob, partialAttempt] : [baseJob],
          partialAttempt ? undefined : retryJob?.id,
        );

        const result = await nativeCrossBeam.sendFiles({
          peerId: resolvedTargetId,
          transferId: Platform.OS === "android" ? baseJob.id : undefined,
          preferWifiDirect: Platform.OS === "android" && preferWifiDirect,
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
            ? {
                ...baseJob,
                ...earlyProgress,
                fromDeviceName: baseJob.fromDeviceName,
                toDeviceName: baseJob.toDeviceName,
                peerId: baseJob.peerId,
                retryable:
                  !isActiveTransfer(earlyProgress.status) &&
                  earlyProgress.status !== "completed",
              }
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
    },
    [jobs, enableMeteredNetworks, publishJobs, saveJobs],
  );

  const reportTransferError = useCallback(
    (error: unknown, context: "discovery" | "transfer" = "transfer") => {
      setTransferStatus(null);
      setTransferError(friendlyErrorMessage(error, context));
    },
    [],
  );

  const startTransfer = useCallback(
    async (
      targetDevice: Device | null,
      files: SelectedFile[] = selectedFiles,
      onQueued?: () => void,
    ) => {
      if (files.length === 0) {
        setTransferError("Choose at least one file first.");
        return;
      }
      if (!targetDevice) {
        setTransferError("Choose a nearby device first.");
        return;
      }
      await sendFileSet(
        files,
        targetDevice.id,
        targetDevice.name,
        undefined,
        targetDevice,
        onQueued,
      );
    },
    [selectedFiles, sendFileSet],
  );

  const retryTransfer = useCallback(
    async (id: string) => {
      const job = jobs.get(id);
      if (!job?.peerId || !job.sourceFiles?.length) {
        setTransferError("Files unavailable. Choose them again.");
        return;
      }
      if (
        Platform.OS === "android" &&
        job.fileResults?.length === job.sourceFiles.length
      ) {
        const outstanding = job.sourceFiles.filter(
          (_, index) => !job.fileResults?.[index]?.integrityVerified,
        );
        if (
          outstanding.length < job.sourceFiles.length &&
          outstanding.length > 0
        ) {
          await sendFileSet(outstanding, job.peerId, job.toDeviceName, job);
          return;
        }
      }
      await sendFileSet(job.sourceFiles, job.peerId, job.toDeviceName, job);
    },
    [jobs, sendFileSet],
  );

  const togglePause = useCallback(
    async (id: string) => {
      const job = jobs.get(id);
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
    },
    [jobs],
  );

  const cancelTransfer = useCallback(async (id: string) => {
    try {
      await nativeCrossBeam.cancelTransfer(id);
    } catch (error) {
      setTransferError(friendlyErrorMessage(error, "cancel"));
    }
  }, []);

  const clearHistory = useCallback(() => {
    ++historyGeneration.current;
    historyCursor.current = null;
    setHasMoreHistory(false);
    for (const [id, job] of jobs) {
      if (!isActiveTransfer(job.status)) jobs.delete(id);
    }
    publishJobs();
    historyWrites.current = historyWrites.current.then(clearTransferHistory);
    return historyWrites.current;
  }, [jobs, publishJobs]);

  const activeTransferExists = transfers.some((job) =>
    isActiveTransfer(job.status),
  );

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
    hasMoreHistory,
    loadingHistoryPage,
    loadMoreHistory,
  };
};
