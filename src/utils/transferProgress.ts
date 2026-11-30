import type { NativeTransferEvent } from "@/native/crossbeamNative";
import type { TransferFileResult, TransferJob } from "@/types/domain";
import { friendlyErrorMessage } from "@/utils/userMessage";

export const ACTIVE_TRANSFER_STATUSES: readonly TransferJob["status"][] = [
  "queued",
  "in-progress",
  "paused",
];

export const isActiveTransfer = (status: TransferJob["status"]) =>
  ACTIVE_TRANSFER_STATUSES.includes(status);

export function applyTransferProgress(
  previous: TransferJob | undefined,
  event: NativeTransferEvent,
  peerName: string,
  now: number,
): TransferJob {
  if (previous && !isActiveTransfer(previous.status)) return previous;

  const statusOnly = event.peerId === "unknown-peer" && !event.fileName;
  const measuredTotal = statusOnly
    ? (previous?.totalBytes ?? 0)
    : event.totalBytes;
  const totalBytes = measuredTotal || previous?.totalBytes || 0;
  const bytesTransferred = statusOnly
    ? (previous?.bytesTransferred ?? 0)
    : event.bytesTransferred;
  const progress =
    event.status === "completed"
      ? 100
      : totalBytes > 0
        ? Math.min(99, Math.floor((bytesTransferred / totalBytes) * 100))
        : 0;
  const terminal = !isActiveTransfer(event.status);
  const errorMessage = event.errorMessage
    ? friendlyErrorMessage(event.errorMessage)
    : undefined;
  const fileResults = [...(previous?.fileResults ?? [])];
  if (event.fileName) {
    const byName = fileResults.findIndex(
      (file) => file.name === event.fileName,
    );
    const index =
      event.fileIndex ?? (byName >= 0 ? byName : fileResults.length);
    const existing = fileResults[index];
    const file: TransferFileResult = {
      name: event.fileName,
      mimeType: event.mimeType ?? existing?.mimeType,
      sizeBytes: event.fileSize ?? existing?.sizeBytes,
      savedUri: event.savedFilePath ?? existing?.savedUri,
      checksum: event.checksum ?? existing?.checksum,
      integrityVerified:
        event.integrityVerified ?? existing?.integrityVerified ?? false,
      status:
        event.integrityVerified ||
        event.savedFilePath ||
        event.status === "completed"
          ? "completed"
          : terminal
            ? "failed"
            : "transferring",
      errorMessage,
    };
    fileResults[index] = file;
  }
  if (terminal) {
    for (const [index, file] of fileResults.entries()) {
      if (!file || file.status === "completed") continue;
      fileResults[index] = {
        ...file,
        status: event.status === "completed" ? "completed" : "failed",
        errorMessage,
      };
    }
  }
  const knownFiles = fileResults.filter(Boolean);
  const knownNames = knownFiles.map((file) => file.name);
  const declaredNames = event.batchFileNames ?? previous?.fileNames ?? [];
  const savedFilePaths = event.savedFilePath
    ? [...new Set([...(previous?.savedFilePaths ?? []), event.savedFilePath])]
    : previous?.savedFilePaths;

  return {
    ...previous,
    id: event.transferId,
    peerId: previous?.peerId ?? event.peerId,
    fromDeviceName: previous?.fromDeviceName ?? peerName,
    toDeviceName: previous?.toDeviceName ?? "This Device",
    fileName:
      knownFiles[0]?.name ??
      declaredNames[0] ??
      previous?.fileName ??
      event.fileName,
    fileNames:
      declaredNames.length > knownNames.length ? declaredNames : knownNames,
    sizeBytes: totalBytes,
    bytesTransferred,
    totalBytes,
    progress,
    status: event.status,
    phase: terminal ? undefined : (event.phase ?? undefined),
    encrypted: previous?.encrypted ?? false,
    startedAt: previous?.startedAt ?? now,
    updatedAt: now,
    errorMessage,
    mimeType: event.mimeType ?? previous?.mimeType,
    checksum: event.checksum ?? previous?.checksum,
    integrityVerified:
      event.status === "completed" &&
      knownFiles.length > 0 &&
      knownFiles.every((file) => file.integrityVerified),
    savedFilePaths,
    fileResults: knownFiles,
    retryable:
      terminal &&
      event.status !== "completed" &&
      Boolean(previous?.peerId && previous.sourceFiles?.length),
  };
}
