import { TransferJob, TransferStatus } from "@/types/domain";

const labels: Record<TransferStatus, string> = {
  blocked: "Needs attention",
  queued: "Getting ready",
  "in-progress": "Sending",
  paused: "Paused",
  completed: "Done",
  failed: "Couldn't send",
  cancelled: "Cancelled",
  rejected: "Declined",
};

export const transferStatusLabel = (status: TransferStatus): string =>
  labels[status];

export const transferPhaseLabel = (job: TransferJob): string => {
  const incoming = job.toDeviceName === "This Device";
  if (job.status === "completed") return incoming ? "Saved" : "Sent";
  if (job.phase === "waiting-for-approval") return "Waiting for approval";
  if (job.status !== "in-progress") return labels[job.status];
  if (job.phase === "verifying" || (job.totalBytes && (job.bytesTransferred ?? 0) >= job.totalBytes)) {
    return "Verifying and saving";
  }
  return `${incoming ? "Receiving" : "Sending"} · ${job.progress}%`;
};

export const transferRouteLabel = (job: TransferJob): string => {
  if (job.fromDeviceName === "This Device") return `Sent to ${job.toDeviceName}`;
  if (job.toDeviceName === "This Device") return `Received from ${job.fromDeviceName}`;
  return `${job.fromDeviceName} → ${job.toDeviceName}`;
};
