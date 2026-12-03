import React from "react";
import { act, create } from "react-test-renderer";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { getTransferHistory, saveTransferHistory } from "@/store/database";
import { useTransferManager } from "../useTransferManager";

jest.mock("expo-document-picker", () => ({}));
jest.mock("expo-network", () => ({}));
jest.mock("@/services/haptics", () => ({
  haptics: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/services/chunkedTransferService", () => ({}));
jest.mock("@/store", () => ({ useAppStore: (select) => select({}) }));
jest.mock("@/store/database", () => ({
  getTransferHistory: jest.fn().mockResolvedValue([]),
  saveTransferHistory: jest.fn().mockResolvedValue(undefined),
  deleteTransferHistory: jest.fn().mockResolvedValue(undefined),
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
  expect(manager.transfers.find((job) => job.id === "native-receipt").status).toBe("completed");
  expect(saveTransferHistory).not.toHaveBeenCalled();
});

test("restores an active native receipt without marking it interrupted", async () => {
  getTransferHistory.mockResolvedValueOnce([{
    id: "background-receipt",
    fileNames: ["sample.txt"],
    startedAt: 1,
    updatedAt: 2,
    status: "in-progress",
    fromDeviceName: "Phone",
    toDeviceName: "This Device",
  }]);
  nativeCrossBeam.getNativeActiveReceiptIds.mockResolvedValueOnce(["background-receipt"]);
  await renderManager(undefined, true);
  expect(manager.transfers.find((job) => job.id === "background-receipt").status).toBe("in-progress");
  expect(saveTransferHistory).not.toHaveBeenCalled();
});
