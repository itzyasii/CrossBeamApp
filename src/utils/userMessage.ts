type ErrorContext = "transfer" | "pairing" | "discovery" | "file" | "share" | "unlock" | "cancel" | "pause";

const fallback: Record<ErrorContext, string> = {
  transfer: "The transfer stopped. Open CrossBeam on both devices and try again.",
  pairing: "We couldn't add this device. Open its pairing code and scan it again.",
  discovery: "We couldn't find nearby devices this time. Open CrossBeam on both devices and search again.",
  file: "We couldn't open the file picker. Try choosing your files again.",
  share: "We couldn't open that shared item. Go back to the original app and share it again.",
  unlock: "We couldn't unlock CrossBeam. Try unlocking it again.",
  cancel: "We couldn't cancel the transfer. Check its progress and try again.",
  pause: "We couldn't change the transfer. Check its progress and try again.",
};

export function friendlyErrorMessage(error: unknown, context: ErrorContext = "transfer"): string {
  // Native modules may reject with a string, an Error, or an object with a message.
  const detail = error && typeof error === "object" && "message" in error ? error.message : error;
  const message = typeof detail === "string" ? detail.toLowerCase() : "";

  if (context === "pairing") {
    if (message.includes("expired")) return "That code has expired. Scan the new code on the other device.";
    if (message.includes("same local network")) return "Connect both devices to the same home or office network, then scan again.";
    if (message.includes("unavailable in this build")) return "Scanning isn't available in this version of CrossBeam. Try Find devices instead.";
    if (/pairing code|invalid json/.test(message)) return "Open the pairing code in CrossBeam on the other device, then scan it here.";
    return fallback.pairing;
  }
  if (context === "unlock" || context === "share" || context === "pause" || context === "cancel") return fallback[context];
  if (/insufficient storage|no space|enospc|not enough.*space/.test(message)) {
    return context === "file" ? "Free up some space on this device, then choose your files again." :
      "There isn't enough room to save the files. Free up space on the receiving device and try again.";
  }
  if (context === "file") return fallback.file;
  if (/nearby.*permission|bluetooth.*permission|permission.*(nearby|bluetooth)/.test(message) ||
      (context === "discovery" && /permission|denied/.test(message))) {
    return "Allow CrossBeam to find nearby devices in your device settings, then search again.";
  }
  if (context === "discovery") return fallback.discovery;
  if (/file.*(open|read)|unable to open file|permission denial.*uri|filenotfound|eacces|source file size changed/.test(message)) {
    return "We couldn't read one of your files. Choose it again from the app where it's saved.";
  }
  if (/approval timed out/.test(message)) return "The request expired before it was accepted. Send again when both devices are ready.";
  if (/transfer rejected by receiver|declined/.test(message)) return "The request to receive these files was declined.";
  if (/unsupported.*protocol/.test(message)) return "These versions of CrossBeam can't share files together. Update the app on both devices and try again.";
  if (/checksum|chunk|checkpoint|size mismatch|corrupt/.test(message)) return "The copy didn't match the original file. Try sending it again.";
  if (/batch is too large|invalid file count/.test(message)) return "That's too much to send at once. Try sending fewer files at a time.";
  if (/file size is not supported/.test(message)) return "This file can't be sent at its current size. Try a smaller file.";
  if (/destination file|publish the received file|storage directory/.test(message)) return "We couldn't save the file on the receiving device. Check its storage and try again.";
  if (/timeout|timed out|device_not_ready|transfer.ready|wi-fi direct|peer|socket|connect|broken pipe/.test(message)) {
    return "We couldn't reach the other device. Make sure Wi-Fi is on and CrossBeam is open on both devices, then try again.";
  }
  return fallback.transfer;
}
