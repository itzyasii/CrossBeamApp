import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

import { useAppStore } from "@/store/appStore";

type VibrationPreference =
  "navigationVibration" | "menuVibration" | "transferVibration";

async function vibrate(
  preference: VibrationPreference,
  pattern: () => Promise<void>,
) {
  if (
    Platform.OS === "web" ||
    Platform.isTV ||
    !useAppStore.getState()[preference]
  )
    return;
  try {
    await pattern();
  } catch {
    // A device can decline or lack haptic feedback.
  }
}

export const haptics = {
  light: () =>
    vibrate("navigationVibration", () =>
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
    ),
  medium: () =>
    vibrate("navigationVibration", () =>
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
    ),
  menu: () =>
    vibrate("menuVibration", () =>
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
    ),
  deviceFound: () =>
    vibrate("transferVibration", () =>
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
    ),
  success: () =>
    vibrate("transferVibration", () =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    ),
  warning: () =>
    vibrate("transferVibration", () =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
    ),
  error: () =>
    vibrate("transferVibration", () =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
    ),
};
