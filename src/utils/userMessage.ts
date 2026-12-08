type ErrorContext =
  | "transfer"
  | "pairing"
  | "discovery"
  | "file"
  | "share"
  | "unlock"
  | "cancel"
  | "pause";

const fallback: Record<ErrorContext, string> = {
  transfer: "Transfer stopped. Try again.",
  pairing: "Scan the pairing code again.",
  discovery: "Could not start nearby discovery. Try again.",
  file: "Choose your files again.",
  share: "Share the item again.",
  unlock: "Try unlocking again.",
  cancel: "Couldn't cancel. Try again.",
  pause: "Couldn't pause or resume.",
};

export function friendlyErrorMessage(
  error: unknown,
  context: ErrorContext = "transfer",
): string {
  // Native modules may reject with a string, an Error, or an object with a message.
  const detail =
    error && typeof error === "object" && "message" in error
      ? error.message
      : error;
  const message = typeof detail === "string" ? detail.toLowerCase() : "";

  if (context === "pairing") {
    if (message.includes("expired")) return "Code expired. Scan the new code.";
    if (message.includes("couldn't reach this device"))
      return "Keep CrossBeam open on both devices and use the same local network.";
    if (message.includes("same local network"))
      return "Use the same local network.";
    if (message.includes("unavailable in this build"))
      return "Scanner unavailable. Find devices.";
    if (/pairing code|invalid json/.test(message))
      return "Scan a CrossBeam pairing code.";
    return fallback.pairing;
  }
  if (context === "share") {
    const limit = message.match(/share up to (\d+) files/);
    if (limit) return `Share up to ${limit[1]} files.`;
    if (message.includes("text is too long"))
      return "Save long text as a file.";
    if (message.includes("some items")) return "Some items failed. Try Files.";
    if (message.includes("readable file or text"))
      return "No readable file or text.";
    return fallback.share;
  }
  if (context === "unlock" || context === "pause" || context === "cancel")
    return fallback[context];
  if (
    /insufficient storage|no space|enospc|not enough.*space|free up space/.test(
      message,
    )
  ) {
    return context === "file"
      ? "Free space and choose files again."
      : "Free space on the receiving device.";
  }
  if (context === "file") return fallback.file;
  if (
    /nearby.*permission|bluetooth.*permission|permission.*(nearby|bluetooth)/.test(
      message,
    ) ||
    (context === "discovery" && /permission|denied/.test(message))
  ) {
    return "Allow nearby access in Settings.";
  }
  if (context === "discovery") {
    if (
      /native.*(unavailable|not installed)|unavailable in this runtime/.test(
        message,
      )
    )
      return "Nearby sharing is unavailable in this build. Install the latest CrossBeam APK.";
    if (/address already in use|eaddrinuse|bind failed/.test(message))
      return "Discovery port is busy. Restart CrossBeam and try again.";
    if (/wifi direct|p2p/.test(message))
      return "Keep Wi-Fi turned on on both devices. No router or internet is required.";
    if (/network.*unreachable|not connected|network is down/.test(message))
      return "Turn on Wi-Fi for direct sharing. No router or internet is required.";
    return fallback.discovery;
  }
  if (
    /file.*(open|read)|unable to open file|permission denial.*uri|filenotfound|eacces|source file size changed|couldn't read one of your files/.test(
      message,
    )
  ) {
    return "Can't read a file. Choose it again.";
  }
  if (/approval timed out|expired before it was accepted/.test(message))
    return "Approval expired. Send again.";
  if (/transfer rejected by receiver|declined/.test(message))
    return "The receiver declined.";
  if (/unsupported.*protocol|versions of crossbeam/.test(message))
    return "Update CrossBeam on both devices.";
  if (
    /checksum|chunk|checkpoint|size mismatch|corrupt|copy didn't match/.test(
      message,
    )
  )
    return "File check failed. Send again.";
  if (/batch is too large|invalid file count|too much to send/.test(message))
    return "Send fewer files at a time.";
  if (/file size is not supported|smaller file/.test(message))
    return "Choose a smaller file.";
  if (
    /destination file|publish the received file|storage directory|couldn't save the file/.test(
      message,
    )
  )
    return "Can't save. Check receiver storage.";
  if (message.includes("limited networks"))
    return "Use Wi-Fi or allow limited networks.";
  if (message.includes("when crossbeam closed"))
    return "Transfer interrupted. Tap Retry.";
  if (/isn't nearby|isn't ready yet/.test(message))
    return "Open CrossBeam on the other device.";
  if (/wifi direct|p2p/.test(message)) {
    return "Keep Wi-Fi turned on on both devices. No router or internet is required.";
  }
  if (
    /timeout|timed out|device_not_ready|transfer.ready|peer|socket|connect|broken pipe|couldn't reach/.test(
      message,
    )
  ) {
    return "Can't connect. Keep Wi-Fi turned on on both devices.";
  }
  return fallback.transfer;
}

export function transferErrorSummary(message: string): string {
  const text = message.trim();
  return text.length <= 42 && !/[\r\n]/.test(text)
    ? text
    : friendlyErrorMessage(text);
}
