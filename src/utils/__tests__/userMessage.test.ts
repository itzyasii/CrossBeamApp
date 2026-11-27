import { friendlyErrorMessage } from "@/utils/userMessage";

describe("messages shown after a failure", () => {
  it.each([
    ["This pairing code has expired", "Scan the new code"],
    ["Pairing code is missing an endpoint", "Open the pairing code"],
    ["Connect both devices to the same local network to use this pairing code", "same home or office network"],
  ])("gives a recovery step for %s", (message, step) => {
    expect(friendlyErrorMessage({ message }, "pairing")).toContain(step);
  });

  it.each([
    ["Approval timed out", "before it was accepted"],
    ["Transfer rejected by receiver", "declined"],
    ["Receiver rejected chunk at offset 1024 for notes.txt", "copy didn't match"],
    ["Insufficient storage for a safe, atomic receive", "Free up space"],
    ["Could not create storage directory", "couldn't save"],
    ["Unable to open file: notes.txt", "Choose it again"],
  ])("explains %s", (message, description) => {
    expect(friendlyErrorMessage(new Error(message))).toContain(description);
  });

  it("keeps unknown native details out of every fallback", () => {
    const message = "java.lang.IllegalStateException: /private/files/key.txt";
    for (const context of ["transfer", "discovery", "pairing", "file", "share", "unlock", "cancel", "pause"] as const) {
      expect(friendlyErrorMessage(message, context)).toBe(friendlyErrorMessage(null, context));
      expect(friendlyErrorMessage(message, context)).not.toMatch(/private|Exception/);
    }
  });
});
