import { deviceReadinessLabel } from "../deviceReadiness";
import { transferPhaseLabel, transferRouteLabel } from "../transferCopy";
import type { Device, TransferJob } from "@/types/domain";

test("nearby routes remain distinguishable when device names match", () => {
  const device: Device = {
    id: "lan",
    name: "Nearby phone",
    platform: "android",
    connection: "local-network",
    isTransferReady: true,
    lastSeenAt: 1,
  };

  expect(deviceReadinessLabel(device)).toBe("Ready · LAN");
  expect(
    deviceReadinessLabel({
      ...device,
      connection: "wifi-direct",
      isTransferReady: false,
    }),
  ).toBe("Connect · Wi-Fi Direct");
});

test("failed and declined receives describe the source without claiming a file was saved", () => {
  const incoming: TransferJob = {
    id: "batch",
    fileNames: ["demo.txt"],
    fromDeviceName: "Nearby phone",
    toDeviceName: "This Device",
    status: "failed",
    sizeBytes: 1,
    bytesTransferred: 0,
    progress: 0,
    encrypted: false,
    startedAt: 1,
    updatedAt: 1,
  };

  expect(transferPhaseLabel(incoming)).toBe("Couldn't receive");
  expect(transferRouteLabel(incoming)).toBe("From Nearby phone");
  expect(transferRouteLabel({ ...incoming, status: "completed" })).toBe(
    "Received from Nearby phone",
  );
});
