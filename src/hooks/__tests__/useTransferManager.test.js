import React from "react";
import { act, create } from "react-test-renderer";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import {
  getActiveTransferHistory,
  getTransferHistoryPage,
  saveTransferHistoryBatch,
} from "@/store/database";
import { useTransferManager } from "../useTransferManager";

jest.mock("expo-document-picker", () => ({}));
jest.mock("expo-network", () => ({}));
jest.mock("@/services/haptics", () => ({
  haptics: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/services/chunkedTransferService", () => ({}));
jest.mock("@/store", () => ({ useAppStore: (select) => select({}) }));
jest.mock("@/store/database", () => ({
  getTransferHistoryPage: jest.fn().mockResolvedValue({ rows: [], next: null }),
  getActiveTransferHistory: jest.fn().mockResolvedValue([]),
  saveTransferHistoryBatch: jest.fn().mockResolvedValue(undefined),
  clearTransferHistory: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("@/native/crossbeamNative", () => ({
  nativeCrossBeam: {
    getNativeActiveReceiptIds: jest.fn().mockResolvedValue([]),
    cleanupPartialTransfers: jest.fn().mockResolvedValue(undefined),
    addIncomingTransferRequestListener: jest.fn(() => jest.fn()),
    addTransferProgressListener: jest.fn(() => jest.fn()),
    isTransferRouteMetered: jest.fn().mockResolvedValue(false),
    sendFiles: jest.fn().mockResolvedValue({ transferId: "outgoing" }),
  },
}));

let view;
let manager;

async function renderManager(onIncomingTransferStarted, loadHistory = false) {
  function TestScreen() {
    manager = useTransferManager([], loadHistory, onIncomingTransferStarted);
    return null;
  }
  await act(async () => {
    view = create(<TestScreen />);
  });
}

afterEach(async () => {
  await act(async () => view.unmount());
  jest.clearAllMocks();
});

test("a scan send requests navigation only once the outgoing job is queued", async () => {
  await renderManager();
  const onQueued = jest.fn();
  const target = {
    id: "peer-android",
    name: "Android",
    connection: "local-network",
    isTransferReady: true,
  };

  await act(async () => manager.startTransfer(target, [], onQueued));
  expect(onQueued).not.toHaveBeenCalled();

  await act(async () =>
    manager.startTransfer(
      target,
      [
        {
          id: "file",
          name: "sample.txt",
          sizeBytes: 10,
          uri: "file:///sample.txt",
        },
      ],
      onQueued,
    ),
  );
  expect(onQueued).toHaveBeenCalledTimes(1);
  expect(nativeCrossBeam.sendFiles).toHaveBeenCalledTimes(1);
  expect(onQueued.mock.invocationCallOrder[0]).toBeLessThan(
    nativeCrossBeam.sendFiles.mock.invocationCallOrder[0],
  );
});

test("incoming navigation waits for an approved transfer to start", async () => {
  const onIncomingTransferStarted = jest.fn();
  await renderManager(onIncomingTransferStarted);
  const [[request]] =
    nativeCrossBeam.addIncomingTransferRequestListener.mock.calls;
  const [[progress]] = nativeCrossBeam.addTransferProgressListener.mock.calls;
  const event = {
    transferId: "incoming",
    peerId: "peer-android",
    bytesTransferred: 0,
    totalBytes: 10,
    batchFileNames: ["sample.txt"],
  };

  await act(async () => {
    request({ transferId: "incoming", peerName: "Android" });
    request({ transferId: "declined", peerName: "Android" });
    progress({ ...event, transferId: "declined", status: "rejected" });
    progress({ ...event, transferId: "other", status: "in-progress" });
  });
  expect(onIncomingTransferStarted).not.toHaveBeenCalled();

  await act(async () => {
    progress({ ...event, status: "in-progress" });
    progress({ ...event, status: "in-progress", bytesTransferred: 10 });
    progress({ ...event, status: "completed", bytesTransferred: 10 });
  });
  expect(onIncomingTransferStarted).toHaveBeenCalledTimes(1);
  expect(manager.transfers.find((job) => job.id === "incoming").status).toBe(
    "completed",
  );
});

test("does not overwrite a transfer receipt already persisted by native code", async () => {
  await renderManager();
  const [[progress]] = nativeCrossBeam.addTransferProgressListener.mock.calls;
  await act(async () => {
    progress({
      transferId: "native-receipt",
      peerId: "peer-phone",
      peerName: "Phone",
      bytesTransferred: 10,
      totalBytes: 10,
      batchFileNames: ["sample.txt"],
      status: "completed",
      nativePersisted: true,
    });
  });
  expect(
    manager.transfers.find((job) => job.id === "native-receipt").status,
  ).toBe("completed");
  expect(
    saveTransferHistoryBatch.mock.calls
      .flatMap(([rows]) => rows)
      .some(
        (job) => job.id === "native-receipt" || job.id === "background-receipt",
      ),
  ).toBe(false);
});

test("restores an active native receipt without marking it interrupted", async () => {
  getActiveTransferHistory.mockResolvedValueOnce([
    {
      id: "background-receipt",
      fileNames: ["sample.txt"],
      startedAt: 1,
      updatedAt: 2,
      status: "in-progress",
      fromDeviceName: "Phone",
      toDeviceName: "This Device",
    },
  ]);
  nativeCrossBeam.getNativeActiveReceiptIds.mockResolvedValueOnce([
    "background-receipt",
  ]);
  await renderManager(undefined, true);
  expect(
    manager.transfers.find((job) => job.id === "background-receipt").status,
  ).toBe("in-progress");
  expect(
    saveTransferHistoryBatch.mock.calls
      .flatMap(([rows]) => rows)
      .some((job) => job.id === "background-receipt"),
  ).toBe(false);
});

test("loads the next database page only once and preserves live transfer records", async () => {
  const first = {
    id: "first",
    fileNames: ["first.txt"],
    startedAt: 10,
    updatedAt: 10,
    status: "completed",
  };
  const next = { startedAt: 10, id: "first" };
  getTransferHistoryPage
    .mockResolvedValueOnce({ rows: [first], next })
    .mockResolvedValueOnce({
      rows: [first, { ...first, id: "older", startedAt: 1 }],
      next: null,
    });
  await renderManager(undefined, true);
  expect(manager.hasMoreHistory).toBe(true);
  const load = manager.loadMoreHistory;
  await act(async () => {
    await Promise.all([load(), load()]);
  });
  expect(getTransferHistoryPage).toHaveBeenCalledTimes(2);
  expect(getTransferHistoryPage).toHaveBeenLastCalledWith(next);
  expect(manager.transfers.map((job) => job.id)).toEqual(["first", "older"]);
  expect(manager.hasMoreHistory).toBe(false);
});

test("transfer handlers remain stable across selected-file updates", async () => {
  await renderManager();
  const { cancelTransfer, retryTransfer, clearHistory, addSelectedFiles } =
    manager;
  await act(async () =>
    addSelectedFiles([
      { id: "file", name: "file.txt", sizeBytes: 1, uri: "file:///file.txt" },
    ]),
  );
  expect(manager.cancelTransfer).toBe(cancelTransfer);
  expect(manager.retryTransfer).toBe(retryTransfer);
  expect(manager.clearHistory).toBe(clearHistory);
});
