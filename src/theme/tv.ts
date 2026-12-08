import { Platform } from "react-native";

export const TV_UI = {
  heading: 36, section: 24, body: 20, label: 18, caption: 16,
  button: 54, focus: 3, gap: 16,
} as const;

// Keep mobile values exactly as authored.
export const tvSize = (mobile: number, tv: number): number =>
  Platform.isTV ? tv : mobile;

export function tvQrSize(width: number, height: number, standalone: boolean) {
  const rail = standalone ? 0 : Math.min(220, Math.round(width * 0.24));
  const content = width - rail - 48;
  return Math.max(100, Math.floor(Math.min(440, height * 0.67, content * 0.51)));
}
