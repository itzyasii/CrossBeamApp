import * as FileSystem from "expo-file-system/legacy";
import { getReferencedTransferPaths } from "@/store/database";

const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const OWNED_TEMP = /^clipboard-beam-([0-9]{13})\.txt$/;

// Only CrossBeam-generated clipboard files are eligible. Never sweep the
// document picker cache, shared storage, received files or other app assets.
export async function cleanExpiredClipboardCache(
  getLivePaths: () => Iterable<string>,
  now = Date.now(),
): Promise<number> {
  const directory = FileSystem.cacheDirectory;
  if (!directory) return 0;
  const candidates = (await FileSystem.readDirectoryAsync(directory)).filter(
    (name) => {
      const match = OWNED_TEMP.exec(name);
      return match && Number(match[1]) < now - RETENTION_MS;
    },
  );
  if (!candidates.length) return 0;
  const stored = await getReferencedTransferPaths();
  const normalize = (path: string) => {
    try {
      return decodeURIComponent(path.replace(/^file:\/\//, ""));
    } catch {
      return path.replace(/^file:\/\//, "");
    }
  };
  const protectedPaths = new Set(Array.from(stored, normalize));
  let removed = 0;
  for (const name of candidates) {
    const uri = directory + name;
    const key = normalize(uri);
    if (protectedPaths.has(key)) continue;
    const info = await FileSystem.getInfoAsync(uri);
    if (
      !info.exists ||
      info.isDirectory ||
      !info.modificationTime ||
      info.modificationTime * 1000 >= now - RETENTION_MS
    )
      continue;
    if (Array.from(getLivePaths(), normalize).includes(key)) continue;
    await FileSystem.deleteAsync(uri, { idempotent: true });
    removed++;
  }
  return removed;
}
