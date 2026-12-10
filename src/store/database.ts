import * as SQLite from "expo-sqlite";
import {
  TransferHistory,
  Device,
  SelectedFile,
  TransferFileResult,
} from "@/types/domain";
import { ACTIVE_TRANSFER_STATUSES } from "@/utils/transferProgress";

let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

const isDatabaseBusy = (error: unknown): boolean =>
  /database (?:is |table is |schema is )?locked|SQLITE_BUSY|SQLITE_LOCKED|database is busy/i.test(
    error instanceof Error ? error.message : String(error),
  );

// WAL does not eliminate writer contention. Retry only transient lock failures.
async function retryBusy<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!isDatabaseBusy(error) || attempt >= 3) throw error;
      await new Promise<void>((resolve) =>
        setTimeout(resolve, 150 * 2 ** attempt),
      );
    }
  }
}

const transferMigrations = {
  localFilePaths: "TEXT",
  savedFilePaths: "TEXT",
  checksum: "TEXT",
  integrityVerified: "INTEGER NOT NULL DEFAULT 0",
  peerId: "TEXT",
  sourceFiles: "TEXT",
  fileResults: "TEXT",
  retryable: "INTEGER NOT NULL DEFAULT 0",
};

const deviceMigrations = {
  profilePhoto: "TEXT",
  trustedFingerprint: "TEXT",
};

const parseStringArray = (value: unknown): string[] => {
  if (typeof value !== "string" || !value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
};

const parseFileNames = (value: unknown): string[] => parseStringArray(value);

const parseJsonArray = <T>(value: unknown): T[] => {
  if (typeof value !== "string" || !value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
};

export const initDatabase = async () => {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const db = await retryBusy(() => SQLite.openDatabaseAsync("crossbeam.db"));
    try {
      await db.execAsync("PRAGMA busy_timeout = 5000;");
      await retryBusy(async () => {
        const journal = await db.getFirstAsync<{ journal_mode: string }>(
          "PRAGMA journal_mode;",
        );
        if (journal?.journal_mode?.toLowerCase() !== "wal") {
          await db.execAsync("PRAGMA journal_mode = WAL;");
        }
        await db.execAsync(`
        CREATE TABLE IF NOT EXISTS transfers (
          id TEXT PRIMARY KEY NOT NULL,
          fileName TEXT,
          fileNames TEXT,
          sizeBytes INTEGER,
          bytesTransferred INTEGER,
          progress REAL,
          status TEXT,
          fromDeviceName TEXT,
          toDeviceName TEXT,
          startedAt INTEGER,
          updatedAt INTEGER,
          errorMessage TEXT,
          mimeType TEXT,
          localFilePaths TEXT,
          savedFilePaths TEXT,
          checksum TEXT,
          integrityVerified INTEGER NOT NULL DEFAULT 0,
          peerId TEXT,
          sourceFiles TEXT,
          fileResults TEXT,
          retryable INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS devices (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          platform TEXT NOT NULL,
          isTrusted INTEGER NOT NULL DEFAULT 0,
          lastSeenAt INTEGER NOT NULL,
          profilePhoto TEXT
        );
      `);
        const columns = await db.getAllAsync<{ name: string }>(
          "PRAGMA table_info(transfers)",
        );
        const existing = new Set(columns.map(({ name }) => name));
        for (const [name, definition] of Object.entries(transferMigrations)) {
          if (!existing.has(name)) {
            await db.execAsync(
              `ALTER TABLE transfers ADD COLUMN ${name} ${definition};`,
            );
          }
        }
        const deviceColumns = await db.getAllAsync<{ name: string }>(
          "PRAGMA table_info(devices)",
        );
        const existingDeviceColumns = new Set(
          deviceColumns.map(({ name }) => name),
        );
        for (const [name, definition] of Object.entries(deviceMigrations)) {
          if (!existingDeviceColumns.has(name)) {
            await db.execAsync(
              `ALTER TABLE devices ADD COLUMN ${name} ${definition};`,
            );
          }
        }
        await db.execAsync(`
        CREATE INDEX IF NOT EXISTS idx_transfers_started_id ON transfers(startedAt DESC, id DESC);
        CREATE INDEX IF NOT EXISTS idx_transfers_status ON transfers(status);
        CREATE INDEX IF NOT EXISTS idx_transfers_updated_at ON transfers(updatedAt DESC);
        CREATE INDEX IF NOT EXISTS idx_transfers_receiver_status_updated ON transfers(toDeviceName, status, updatedAt DESC);
      `);
      });
      return db;
    } catch (error) {
      await db.closeAsync().catch(() => {});
      throw error;
    }
  })().catch((error) => {
    console.error("[Database] Initialization failed:", error);
    initPromise = null;
    throw error;
  });

  return initPromise;
};

const mapTransferRow = (row: any): TransferHistory => ({
  id: row.id,
  fileName: row.fileName,
  fileNames: parseFileNames(row.fileNames),
  sizeBytes: row.sizeBytes,
  bytesTransferred: row.bytesTransferred,
  totalBytes: row.sizeBytes,
  progress: row.progress,
  status: row.status,
  fromDeviceName: row.fromDeviceName,
  toDeviceName: row.toDeviceName,
  encrypted: false,
  startedAt: row.startedAt,
  updatedAt: row.updatedAt,
  errorMessage: row.errorMessage,
  mimeType: row.mimeType,
  localFilePaths: parseStringArray(row.localFilePaths),
  savedFilePaths: parseStringArray(row.savedFilePaths),
  checksum: row.checksum ?? undefined,
  integrityVerified: row.integrityVerified === 1,
  peerId: row.peerId ?? undefined,
  sourceFiles: parseJsonArray<SelectedFile>(row.sourceFiles),
  fileResults: parseJsonArray<TransferFileResult>(row.fileResults),
  retryable: row.retryable === 1,
});

export const getTransferHistory = async (
  recentReceivedLimit?: number,
): Promise<TransferHistory[]> => {
  try {
    const database = await initDatabase();
    const result =
      recentReceivedLimit === undefined
        ? await database.getAllAsync<any>(
            "SELECT * FROM transfers ORDER BY updatedAt DESC",
          )
        : await database.getAllAsync<any>(
            "SELECT * FROM transfers WHERE toDeviceName = ? AND status = ? ORDER BY updatedAt DESC LIMIT ?",
            "This Device",
            "completed",
            recentReceivedLimit,
          );
    return result.map(mapTransferRow);
  } catch (e) {
    console.error("[Database] getTransferHistory error:", e);
    return [];
  }
};

export const clearTransferHistory = async () => {
  try {
    const database = await initDatabase();
    const placeholders = ACTIVE_TRANSFER_STATUSES.map(() => "?").join(", ");
    await database.runAsync(
      `DELETE FROM transfers WHERE status IS NULL OR status NOT IN (${placeholders})`,
      [...ACTIVE_TRANSFER_STATUSES],
    );
  } catch (e) {
    console.error("[Database] clearTransferHistory error:", e);
  }
};

export const deleteTransferHistory = async (id: string) => {
  try {
    const database = await initDatabase();
    await database.runAsync("DELETE FROM transfers WHERE id = ?", [id]);
  } catch (e) {
    console.error("[Database] deleteTransferHistory error:", e);
  }
};

const TRANSFER_INSERT = `INSERT OR REPLACE INTO transfers (id, fileName, fileNames, sizeBytes, bytesTransferred, progress, status, fromDeviceName, toDeviceName, startedAt, updatedAt, errorMessage, mimeType, localFilePaths, savedFilePaths, checksum, integrityVerified, peerId, sourceFiles, fileResults, retryable)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
const transferBindings = (transfer: TransferHistory) => [
  transfer.id,
  transfer.fileName ?? null,
  JSON.stringify(transfer.fileNames ?? []),
  transfer.sizeBytes ?? 0,
  transfer.bytesTransferred ?? 0,
  transfer.progress ?? 0,
  transfer.status ?? "queued",
  transfer.fromDeviceName ?? "unknown",
  transfer.toDeviceName ?? "unknown",
  transfer.startedAt ?? Date.now(),
  transfer.updatedAt ?? Date.now(),
  transfer.errorMessage ?? null,
  transfer.mimeType ?? null,
  JSON.stringify(transfer.localFilePaths ?? []),
  JSON.stringify(transfer.savedFilePaths ?? []),
  transfer.checksum ?? null,
  transfer.integrityVerified ? 1 : 0,
  transfer.peerId ?? null,
  JSON.stringify(transfer.sourceFiles ?? []),
  JSON.stringify(transfer.fileResults ?? []),
  transfer.retryable ? 1 : 0,
];

export const saveTransferHistoryBatch = async (
  transfers: TransferHistory[],
  deletedId?: string,
): Promise<void> => {
  if (!transfers.length && !deletedId) return;
  const database = await initDatabase();
  await retryBusy(async () => {
    // Exclusive transaction keeps unrelated async writes outside this batch.
    await database.withExclusiveTransactionAsync(async (transaction) => {
      for (const transfer of transfers) {
        await transaction.runAsync(TRANSFER_INSERT, transferBindings(transfer));
      }
      if (deletedId)
        await transaction.runAsync("DELETE FROM transfers WHERE id = ?", [
          deletedId,
        ]);
    });
  });
};

export const saveTransferHistory = async (transfer: TransferHistory) => {
  try {
    await saveTransferHistoryBatch([transfer]);
  } catch (error) {
    console.error("[Database] saveTransferHistory error:", error);
  }
};

export type HistoryCursor = { startedAt: number; id: string };
export type HistoryPage = {
  rows: TransferHistory[];
  next: HistoryCursor | null;
};
export const getTransferHistoryPage = async (
  cursor: HistoryCursor | null = null,
  limit = 100,
): Promise<HistoryPage> => {
  const database = await initDatabase();
  const size = Math.min(500, Math.max(1, Math.floor(limit)));
  const rows = await database.getAllAsync<any>(
    cursor
      ? "SELECT * FROM transfers WHERE (startedAt < ? OR (startedAt = ? AND id < ?)) ORDER BY startedAt DESC, id DESC LIMIT ?"
      : "SELECT * FROM transfers ORDER BY startedAt DESC, id DESC LIMIT ?",
    cursor
      ? [cursor.startedAt, cursor.startedAt, cursor.id, size + 1]
      : [size + 1],
  );
  const page = rows.slice(0, size).map(mapTransferRow);
  const last = page[page.length - 1];
  return {
    rows: page,
    next:
      rows.length > size && last
        ? { startedAt: last.startedAt, id: last.id }
        : null,
  };
};

/** Fail closed: cleanup callers must not treat a database failure as no references. */
export const getReferencedTransferPaths = async (): Promise<Set<string>> => {
  const database = await initDatabase();
  const rows = await database.getAllAsync<{
    localFilePaths: string | null;
    savedFilePaths: string | null;
    sourceFiles: string | null;
    fileResults: string | null;
  }>(
    "SELECT localFilePaths, savedFilePaths, sourceFiles, fileResults FROM transfers",
  );
  const paths = new Set<string>();
  for (const row of rows) {
    for (const raw of [
      row.localFilePaths,
      row.savedFilePaths,
      row.sourceFiles,
      row.fileResults,
    ]) {
      if (!raw) continue;
      const entries: unknown = JSON.parse(raw);
      if (!Array.isArray(entries))
        throw new Error("Invalid transfer path data");
      for (const item of entries) {
        if (typeof item === "string") paths.add(item);
        else if (item && typeof item === "object") {
          for (const key of ["uri", "savedUri"] as const) {
            const value = (item as Record<string, unknown>)[key];
            if (typeof value === "string") paths.add(value);
          }
        }
      }
    }
  }
  return paths;
};

export const getActiveTransferHistory = async (): Promise<
  TransferHistory[]
> => {
  const database = await initDatabase();
  const placeholders = ACTIVE_TRANSFER_STATUSES.map(() => "?").join(", ");
  return (
    await database.getAllAsync<any>(
      `SELECT * FROM transfers WHERE status IN (${placeholders})`,
      [...ACTIVE_TRANSFER_STATUSES],
    )
  ).map(mapTransferRow);
};

export const getTrustedDevices = async (): Promise<Device[]> => {
  try {
    const database = await initDatabase();
    const result = await database.getAllAsync<any>(
      "SELECT * FROM devices WHERE isTrusted = 1",
    );
    return result.map((row: any) => ({
      id: row.id,
      name: row.name,
      platform: row.platform as any,
      connection: "local-network",
      isTrusted: true,
      deviceKey: row.id.startsWith("peer-") ? row.id.slice(5) : undefined,
      trustedFingerprint: row.trustedFingerprint ?? undefined,
      lastSeenAt: row.lastSeenAt,
      profilePhoto: row.profilePhoto ?? undefined,
    }));
  } catch (e) {
    console.error("[Database] getTrustedDevices error:", e);
    return [];
  }
};

export const saveDevice = async (device: Device) => {
  try {
    const database = await initDatabase();
    await database.runAsync(
      `INSERT INTO devices (id, name, platform, isTrusted, lastSeenAt, profilePhoto, trustedFingerprint) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, platform=excluded.platform, isTrusted=excluded.isTrusted, lastSeenAt=excluded.lastSeenAt, profilePhoto=COALESCE(excluded.profilePhoto, devices.profilePhoto), trustedFingerprint=COALESCE(excluded.trustedFingerprint, devices.trustedFingerprint)`,
      [
        device.id,
        device.name,
        device.platform,
        device.isTrusted ? 1 : 0,
        device.lastSeenAt,
        device.profilePhoto ?? null,
        device.trustedFingerprint ?? null,
      ],
    );
    return true;
  } catch (e) {
    console.error("[Database] saveDevice error:", e);
    return false;
  }
};

export const removeTrustedDevice = async (deviceId: string) => {
  try {
    const database = await initDatabase();
    await database.runAsync(
      "UPDATE devices SET isTrusted = 0, trustedFingerprint = NULL, lastSeenAt = ? WHERE id = ?",
      [Date.now(), deviceId],
    );
    return true;
  } catch (e) {
    console.error("[Database] removeTrustedDevice error:", e);
    return false;
  }
};

export const getAnalyticsData = async () => {
  try {
    const database = await initDatabase();

    const rows = await database.getAllAsync<any>(
      "SELECT * FROM transfers ORDER BY updatedAt DESC",
    );
    const transfers = rows.map((row: any) => ({
      id: row.id,
      fileName: row.fileName,
      fileNames: parseFileNames(row.fileNames),
      sizeBytes: row.sizeBytes,
      bytesTransferred: row.bytesTransferred,
      totalBytes: row.sizeBytes,
      progress: row.progress,
      status: row.status,
      fromDeviceName: row.fromDeviceName,
      toDeviceName: row.toDeviceName,
      encrypted: false,
      startedAt: row.startedAt,
      updatedAt: row.updatedAt,
      errorMessage: row.errorMessage,
    })) as TransferHistory[];

    const completed = transfers.filter(
      (transfer) => transfer.status === "completed",
    );
    const failed = transfers.filter(
      (transfer) =>
        transfer.status === "failed" ||
        transfer.status === "blocked" ||
        transfer.status === "rejected",
    );
    const totalBytes = completed.reduce(
      (sum, transfer) => sum + (transfer.sizeBytes ?? 0),
      0,
    );
    const totalFiles = completed.reduce(
      (sum, transfer) =>
        sum +
        Math.max(transfer.fileNames?.length ?? 0, transfer.fileName ? 1 : 0),
      0,
    );
    const totalFailed = failed.length;

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const dailyBytes = Array.from({ length: 7 }, (_, index) => {
      const dayStart =
        startOfToday.getTime() - (6 - index) * 24 * 60 * 60 * 1000;
      const dayEnd = dayStart + 24 * 60 * 60 * 1000;
      return completed
        .filter(
          (transfer) =>
            transfer.updatedAt >= dayStart && transfer.updatedAt < dayEnd,
        )
        .reduce((sum, transfer) => sum + (transfer.sizeBytes ?? 0), 0);
    });

    const deviceTotals = new Map<string, number>();
    completed.forEach((transfer) => {
      const peerName =
        transfer.fromDeviceName === "This Device"
          ? transfer.toDeviceName
          : transfer.fromDeviceName;
      deviceTotals.set(
        peerName,
        (deviceTotals.get(peerName) ?? 0) + (transfer.sizeBytes ?? 0),
      );
    });

    const topDevices = Array.from(deviceTotals.entries())
      .map(([name, bytes]) => ({ name, bytes }))
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 5);

    return {
      totalBytes,
      totalFiles,
      totalFailed,
      totalJobs: transfers.length,
      dailyBytes,
      topDevices,
      recentTransfers: transfers.slice(0, 8),
    };
  } catch (e) {
    console.error("[Database] getAnalyticsData error:", e);
    return {
      totalBytes: 0,
      totalFiles: 0,
      totalFailed: 0,
      totalJobs: 0,
      dailyBytes: [0, 0, 0, 0, 0, 0, 0],
      topDevices: [],
      recentTransfers: [],
    };
  }
};
