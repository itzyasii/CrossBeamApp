import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

import { useAppStore } from "@/store/appStore";

async function vibrate(pattern: () => Promise<void>) {
  if (
    Platform.OS === "web" ||
    Platform.isTV ||
    !useAppStore.getState().hapticsEnabled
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
    vibrate(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  medium: () =>
    vibrate(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  menu: () =>
    vibrate(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  deviceFound: () =>
    vibrate(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  success: () =>
    vibrate(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    ),
  warning: () =>
    vibrate(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
    ),
  error: () =>
    vibrate(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
    ),
};
