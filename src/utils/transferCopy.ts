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
  if (incoming && job.status === "failed") return "Couldn't receive";
  if (job.phase === "waiting-for-approval") return "Waiting for approval";
  if (job.status !== "in-progress") return labels[job.status];
  if (
    job.phase === "verifying" ||
    (job.totalBytes && (job.bytesTransferred ?? 0) >= job.totalBytes)
  ) {
    return "Verifying and saving";
  }
  return `${incoming ? "Receiving" : "Sending"} · ${job.progress}%`;
};

export const transferRouteLabel = (job: TransferJob): string => {
  if (job.fromDeviceName === "This Device") {
    return `${job.status === "completed" ? "Sent to" : "To"} ${job.toDeviceName}`;
  }
  if (job.toDeviceName === "This Device") {
    return `${job.status === "completed" ? "Received from" : "From"} ${job.fromDeviceName}`;
  }
  return `${job.fromDeviceName} → ${job.toDeviceName}`;
};
