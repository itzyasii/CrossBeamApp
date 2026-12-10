import type { ViewStyle, TextStyle } from "react-native";

/** Explicit Yoga direction follows the selected app locale, not the OS locale.
 * Use an LTR island for physical coordinates, QR matrices and pager offsets.
 */
export const layoutDirection = (rtl: boolean): ViewStyle => ({
  direction: rtl ? "rtl" : "ltr",
});
export const LTR_LAYOUT: ViewStyle = { direction: "ltr" };
export const readingDirection = (rtl: boolean): TextStyle => ({
  writingDirection: rtl ? "rtl" : "ltr",
});
export const directionalIcon = (rtl: boolean): ViewStyle => ({
  transform: [{ scaleX: rtl ? -1 : 1 }],
});
/** Physical pager indexes stay LTR; semantic indexes follow the reading order. */
export function physicalPage(
  index: number,
  total: number,
  rtl: boolean,
): number {
  return rtl ? total - 1 - index : index;
}
export const logicalPage = physicalPage;
export function drawerSwipe(
  rtl: boolean,
  translationX: number,
  startX: number,
  width: number,
  open: boolean,
): "open" | "close" | null {
  const inward = rtl ? -translationX : translationX;
  const fromStart = rtl ? startX >= width - 50 : startX <= 50;
  if (!open && fromStart && inward > 100) return "open";
  if (open && inward < -100) return "close";
  return null;
}
