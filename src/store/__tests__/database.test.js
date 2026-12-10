jest.mock("expo-sqlite", () => ({ openDatabaseAsync: jest.fn() }));

function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function loadDatabase(db) {
  jest.resetModules();
  const { openDatabaseAsync } = require("expo-sqlite");
  openDatabaseAsync.mockResolvedValue(db);
  return { ...require("../database"), openDatabaseAsync };
}

test("concurrent users wait for the shared database migration", async () => {
  const migrationStarted = deferred();
  const migrationFinished = deferred();
  const db = {
    getFirstAsync: jest.fn().mockResolvedValue({ journal_mode: "wal" }),
    execAsync: jest.fn((sql) => {
      if (!sql.startsWith("ALTER TABLE")) return Promise.resolve();
      migrationStarted.resolve();
      return migrationFinished.promise;
    }),
    getAllAsync: jest.fn().mockResolvedValue([{ name: "localFilePaths" }]),
  };
  const { initDatabase, openDatabaseAsync } = loadDatabase(db);
  const first = initDatabase();
  await migrationStarted.promise;
  const ready = jest.fn();
  const second = initDatabase().then(ready);
  await Promise.resolve();
  expect(ready).not.toHaveBeenCalled();

  migrationFinished.resolve();
  await Promise.all([first, second]);
  expect(ready).toHaveBeenCalledWith(db);
  expect(openDatabaseAsync).toHaveBeenCalledTimes(1);
  expect(db.execAsync).not.toHaveBeenCalledWith(
    expect.stringContaining("ADD COLUMN localFilePaths"),
  );
  expect(db.execAsync).toHaveBeenCalledWith(
    expect.stringContaining("ADD COLUMN retryable"),
  );
});

test("retries a transient database lock without reopening the shared connection", async () => {
  const db = {
    getFirstAsync: jest.fn().mockResolvedValue({ journal_mode: "wal" }),
    execAsync: jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("database is locked"))
      .mockResolvedValue(undefined),
    getAllAsync: jest.fn().mockResolvedValue([]),
    closeAsync: jest.fn().mockResolvedValue(undefined),
  };
  const { initDatabase, openDatabaseAsync } = loadDatabase(db);
  await expect(initDatabase()).resolves.toBe(db);
  expect(openDatabaseAsync).toHaveBeenCalledTimes(1);
  expect(db.execAsync).toHaveBeenCalledWith("PRAGMA busy_timeout = 5000;");
  expect(db.execAsync).not.toHaveBeenCalledWith("PRAGMA journal_mode = WAL;");
  expect(db.closeAsync).not.toHaveBeenCalled();
});

test("clearing history deletes finished transfers without rewriting active transfers", async () => {
  const db = {
    getFirstAsync: jest.fn().mockResolvedValue({ journal_mode: "wal" }),
    execAsync: jest.fn().mockResolvedValue(undefined),
    getAllAsync: jest.fn().mockResolvedValue([]),
    runAsync: jest.fn().mockResolvedValue(undefined),
  };
  const { clearTransferHistory } = loadDatabase(db);

  await clearTransferHistory();

  expect(db.runAsync).toHaveBeenCalledTimes(1);
  expect(db.runAsync).toHaveBeenCalledWith(
    "DELETE FROM transfers WHERE status IS NULL OR status NOT IN (?, ?, ?)",
    ["queued", "in-progress", "paused"],
  );
});
