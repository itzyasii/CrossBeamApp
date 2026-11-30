const FIVE_GB = 5 * 1024 * 1024 * 1024;

export const supportsLargeTransfer = (sizeBytes: number): boolean =>
  sizeBytes >= FIVE_GB;

export { formatBytes as formatSize } from "@/utils/helpers";
