import React from "react";
import { act, create } from "react-test-renderer";
import { AppState } from "react-native";
import { useIncomingTransferApprovals } from "../useIncomingTransferApprovals";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { getTrustedDevices, saveDevice } from "@/store/database";
import { platformFeatureService } from "@/services/platformFeatureService";

jest.mock("@/native/crossbeamNative", () => ({
  nativeCrossBeam: {
    addIncomingTransferRequestListener: jest.fn(() => jest.fn()),
    addTransferProgressListener: jest.fn(() => jest.fn()),
    respondToIncomingTransfer: jest.fn().mockResolvedValue(undefined),
    getPendingIncomingRequests: jest.fn().mockResolvedValue([]),
    isIncomingPending: jest.fn().mockResolvedValue(true),
    playIncomingTransferSound: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock("@/store/database", () => ({
  getTrustedDevices: jest.fn().mockResolvedValue([]),
  saveDevice: jest.fn().mockResolvedValue(true),
}));
jest.mock("@/store/appStore", () => ({
  useAppStore: {
    getState: () => ({ enableNotifications: false, tvIncomingSound: false }),
  },
}));
jest.mock("@/services/notificationService", () => ({
  notificationService: {
    requestPermissions: jest.fn().mockResolvedValue(undefined),
    dismissIncomingTransferRequest: jest.fn().mockResolvedValue(undefined),
    showIncomingTransferRequest: jest.fn().mockResolvedValue(undefined),
    addResponseListener: jest.fn(() => jest.fn()),
  },
}));
jest.mock("@/services/haptics", () => ({
  haptics: { warning: jest.fn(), success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/services/platformFeatureService", () => ({
  platformFeatureService: {
    getApprovals: jest.fn().mockResolvedValue([]),
    queueApproval: jest.fn(async (request, id) => ({
      ...request,
      id,
      status: "pending",
    })),
    updateApproval: jest.fn().mockResolvedValue([]),
    getFreeDiskBytes: jest.fn().mockResolvedValue(100000),
  },
}));

const fingerprint = "a".repeat(64);
const request = (id, overrides = {}) => ({
  transferId: id,
  peerId: "peer-phone",
  peerName: "Phone",
  verifiedDeviceKey: "phone",
  verifiedFingerprint: fingerprint,
  verifiedPlatform: "android",
  fileNames: ["sample.txt"],
  sizeBytes: 10,
  requestedAt: 1,
  ...overrides,
});

let screen, state, receive, progress;
async function mount(known = []) {
  function Harness() {
    state = useIncomingTransferApprovals(known);
    return null;
  }
  await act(async () => {
    screen = create(<Harness />);
  });
  receive = nativeCrossBeam.addIncomingTransferRequestListener.mock.calls[0][0];
  progress = nativeCrossBeam.addTransferProgressListener.mock.calls[0][0];
}
beforeEach(() => {
  jest.clearAllMocks();
  AppState.currentState = "active";
  getTrustedDevices.mockResolvedValue([]);
  jest
    .spyOn(AppState, "addEventListener")
    .mockReturnValue({ remove: jest.fn() });
});
afterEach(async () => {
  if (screen) await act(async () => screen.unmount());
  screen = undefined;
  jest.restoreAllMocks();
});

test("auto-accepts only an exact saved verified fingerprint", async () => {
  getTrustedDevices.mockResolvedValue([
    { id: "peer-phone", trustedFingerprint: fingerprint },
  ]);
  await mount();
  await act(async () => receive(request("matched")));
  expect(nativeCrossBeam.respondToIncomingTransfer).toHaveBeenCalledWith(
    "matched",
    true,
  );
  expect(state.activeApproval).toBeNull();
});

test.each([undefined, "b".repeat(64)])(
  "requires approval for absent or mismatched fingerprints (%s)",
  async (value) => {
    getTrustedDevices.mockResolvedValue([
      { id: "peer-phone", trustedFingerprint: fingerprint },
    ]);
    await mount([{ id: "peer-phone", name: "Phone", isTrusted: true }]);
    await act(async () =>
      receive(request("unmatched", { verifiedFingerprint: value })),
    );
    expect(nativeCrossBeam.respondToIncomingTransfer).not.toHaveBeenCalled();
    expect(state.activeApproval.transferId).toBe("unmatched");
  },
);

test("deduplicates incoming requests and advances the manual queue after rejection", async () => {
  await mount();
  await act(async () => {
    await receive(request("first"));
    await receive(request("first"));
    await receive(request("second"));
  });
  expect(platformFeatureService.queueApproval).toHaveBeenCalledTimes(2);
  expect(state.activeApproval.transferId).toBe("first");
  await act(async () =>
    state.handleApprovalAction(state.activeApproval.id, "rejected"),
  );
  expect(nativeCrossBeam.respondToIncomingTransfer).toHaveBeenCalledWith(
    "first",
    false,
  );
  expect(state.activeApproval.transferId).toBe("second");
});

test.each(["completed", "failed"])(
  "persists explicit sender trust only after successful completion (%s)",
  async (status) => {
    await mount();
    await act(async () => receive(request("trust")));
    await act(async () =>
      state.handleApprovalAction(state.activeApproval.id, "trusted"),
    );
    expect(saveDevice).not.toHaveBeenCalled();
    await act(async () => progress({ transferId: "trust", status }));
    if (status === "completed") {
      expect(saveDevice).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "peer-phone",
          isTrusted: true,
          trustedFingerprint: fingerprint,
        }),
      );
    } else expect(saveDevice).not.toHaveBeenCalled();
  },
);
