import {
  friendlyErrorMessage,
  transferErrorSummary,
} from "@/utils/userMessage";

describe("messages shown after a failure", () => {
  it.each([
    ["This pairing code has expired", "Scan the new code"],
    ["Pairing code is missing an endpoint", "Scan a CrossBeam pairing code"],
    [
      "Connect both devices to the same local network to use this pairing code",
      "same local network",
    ],
  ])("gives a recovery step for %s", (message, step) => {
    expect(friendlyErrorMessage({ message }, "pairing")).toContain(step);
  });

  it.each([
    ["Approval timed out", "Approval expired. Send again"],
    ["Transfer rejected by receiver", "declined"],
    [
      "Receiver rejected chunk at offset 1024 for notes.txt",
      "File check failed",
    ],
    [
      "Insufficient storage for a safe, atomic receive",
      "Free space on the receiving device",
    ],
    ["Could not create storage directory", "Check receiver storage"],
    ["Unable to open file: notes.txt", "Choose it again"],
  ])("explains %s", (message, description) => {
    const copy = friendlyErrorMessage(new Error(message));
    expect(copy).toContain(description);
    expect(copy).not.toMatch(/[\r\n]/);
    expect(copy.length).toBeLessThanOrEqual(42);
  });

  it("keeps the file limit in the Android share error", () => {
    expect(
      friendlyErrorMessage("Share up to 100 files at a time.", "share"),
    ).toBe("Share up to 100 files.");
  });

  it("summarizes older transfer errors already saved in History", () => {
    expect(
      transferErrorSummary(
        "This stopped when CrossBeam closed. Tap Retry to send it again.",
      ),
    ).toBe("Transfer interrupted. Tap Retry.");
    expect(
      transferErrorSummary(
        "The copy didn't match the original file.\nTry sending it again.",
      ),
    ).toBe("File check failed. Send again.");
    expect(transferErrorSummary("Open CrossBeam on the other device.")).toBe(
      "Open CrossBeam on the other device.",
    );
  });

  it("keeps unknown native details out of every fallback", () => {
    const message = "java.lang.IllegalStateException: /private/files/key.txt";
    for (const context of [
      "transfer",
      "discovery",
      "pairing",
      "file",
      "share",
      "unlock",
      "cancel",
      "pause",
    ] as const) {
      expect(friendlyErrorMessage(message, context)).toBe(
        friendlyErrorMessage(null, context),
      );
      expect(friendlyErrorMessage(message, context)).not.toMatch(
        /private|Exception/,
      );
    }
  });
});
