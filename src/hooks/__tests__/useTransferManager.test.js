import React from "react";
import { act, create } from "react-test-renderer";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { useTransferManager } from "../useTransferManager";

jest.mock("expo-document-picker", () => ({}));
jest.mock("expo-network", () => ({}));
jest.mock("@/services/haptics", () => ({
  haptics: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/services/chunkedTransferService", () => ({}));
jest.mock("@/store", () => ({ useAppStore: (select) => select({}) }));
jest.mock("@/store/database", () => ({
  saveTransferHistory: jest.fn().mockResolvedValue(undefined),
  deleteTransferHistory: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("@/native/crossbeamNative", () => ({
  nativeCrossBeam: {
    cleanupPartialTransfers: jest.fn().mockResolvedValue(undefined),
    addIncomingTransferRequestListener: jest.fn(() => jest.fn()),
    addTransferProgressListener: jest.fn(() => jest.fn()),
    isTransferRouteMetered: jest.fn().mockResolvedValue(false),
    sendFiles: jest.fn().mockResolvedValue({ transferId: "outgoing" }),
  },
}));

let view;
let manager;

async function renderManager(onIncomingTransferStarted) {
  function TestScreen() {
    manager = useTransferManager([], false, onIncomingTransferStarted);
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
