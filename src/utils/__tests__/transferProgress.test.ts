import type { NativeTransferEvent } from "@/native/crossbeamNative";
import { applyTransferProgress } from "@/utils/transferProgress";
import { transferPhaseLabel } from "@/utils/transferCopy";

const received: NativeTransferEvent = {
  transferId: "transfer-1",
  peerId: "peer-1",
  bytesTransferred: 10,
  totalBytes: 10,
  status: "in-progress",
  fileName: "photo.jpg",
  fileIndex: 0,
  fileSize: 10,
};

describe("transfer progress", () => {
  it("reports approval, verification of a zero-byte batch, and save separately", () => {
    const batch = {
      ...received,
      fileName: undefined,
      bytesTransferred: 0,
      totalBytes: 0,
    };
    const waiting = applyTransferProgress(
      undefined,
      {
        ...batch,
        status: "queued",
        phase: "waiting-for-approval",
      },
      "Phone",
      1,
    );
    const verifying = applyTransferProgress(
      waiting,
      {
        ...batch,
        phase: "verifying",
      },
      "Phone",
      2,
    );
    const saved = applyTransferProgress(
      verifying,
      { ...batch, status: "completed" },
      "Phone",
      3,
    );

    expect([waiting, verifying, saved].map(transferPhaseLabel)).toEqual([
      "Waiting for approval",
      "Verifying and saving",
      "Saved",
    ]);
  });

  it("keeps the declared batch size when only the first file arrived", () => {
    const batch = applyTransferProgress(
      undefined,
      {
        ...received,
        fileName: undefined,
        batchFileNames: ["photo.jpg", "notes.txt"],
      },
      "Phone",
      1,
    );
    const firstSaved = applyTransferProgress(
      batch,
      {
        ...received,
        savedFilePath: "content://media/1",
        integrityVerified: true,
      },
      "Phone",
      2,
    );
    const failed = applyTransferProgress(
      firstSaved,
      {
        ...received,
        status: "failed",
        fileName: undefined,
      },
      "Phone",
      3,
    );

    expect(failed.fileNames).toEqual(["photo.jpg", "notes.txt"]);
    expect(failed.fileResults).toMatchObject([
      { name: "photo.jpg", status: "completed" },
    ]);
  });

  it("waits for a commit acknowledgement even after all bytes arrive", () => {
    const copying = applyTransferProgress(undefined, received, "Phone", 1);
    expect(copying).toMatchObject({ status: "in-progress", progress: 99 });

    const failed = applyTransferProgress(
      copying,
      {
        ...received,
        status: "failed",
        fileName: undefined,
        errorMessage: "Checksum mismatch",
      },
      "Phone",
      2,
    );
    expect(failed).toMatchObject({
      status: "failed",
      progress: 99,
      integrityVerified: false,
    });
    expect(applyTransferProgress(failed, received, "Phone", 3)).toBe(failed);
  });

  it("keeps separately committed files with the same name, including empty files", () => {
    const first = applyTransferProgress(
      undefined,
      {
        ...received,
        savedFilePath: "content://media/1",
        integrityVerified: true,
      },
      "Phone",
      1,
    );
    const second = applyTransferProgress(
      first,
      {
        ...received,
        fileIndex: 1,
        fileSize: 0,
        savedFilePath: "content://media/2",
        integrityVerified: true,
      },
      "Phone",
      2,
    );
    const committed = applyTransferProgress(
      second,
      {
        ...received,
        fileName: undefined,
        status: "completed",
      },
      "Phone",
      3,
    );
    expect(committed).toMatchObject({
      status: "completed",
      progress: 100,
      integrityVerified: true,
    });
    expect(committed.fileResults).toMatchObject([
      { name: "photo.jpg", sizeBytes: 10, savedUri: "content://media/1" },
      { name: "photo.jpg", sizeBytes: 0, savedUri: "content://media/2" },
    ]);
  });

  it("preserves measured progress and saved files after a status-only event", () => {
    const copying = applyTransferProgress(
      undefined,
      {
        ...received,
        bytesTransferred: 5,
        savedFilePath: "content://media/1",
        integrityVerified: true,
      },
      "Phone",
      1,
    );
    const paused = applyTransferProgress(
      copying,
      {
        ...received,
        status: "paused",
        peerId: "unknown-peer",
        fileName: undefined,
        bytesTransferred: 0,
        totalBytes: 1,
      },
      "unknown-peer",
      2,
    );
    expect(paused).toMatchObject({
      status: "paused",
      progress: 50,
      savedFilePaths: ["content://media/1"],
    });
  });
});
