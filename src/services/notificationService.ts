import { isRunningInExpoGo } from "expo";
import { Platform } from "react-native";

import { IncomingApprovalRequest } from "@/services/platformFeatureService";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { formatBytes } from "@/utils/helpers";
import { useAppStore } from "@/store/appStore";

type NotificationsModule = typeof import("expo-notifications");

const INCOMING_CATEGORY = "incoming-transfer";
const INCOMING_CHANNEL = "incoming-transfers";
const VIBRATION_PATTERN = [0, 250, 180, 250];

async function getAlertTrigger(
  notifications: NotificationsModule,
  sound: boolean,
  vibration: boolean,
) {
  if (Platform.OS !== "android") return null;
  const channelId =
    sound && vibration
      ? INCOMING_CHANNEL
      : INCOMING_CHANNEL +
        (sound ? "-sound" : vibration ? "-vibrate" : "-silent");
  const suffix =
    sound && vibration
      ? ""
      : sound
        ? " (sound only)"
        : vibration
          ? " (vibration only)"
          : " (silent)";
  await notifications.setNotificationChannelAsync(channelId, {
    name: "Incoming Transfers" + suffix,
    importance: notifications.AndroidImportance.HIGH,
    sound: sound ? "default" : null,
    enableVibrate: vibration,
    vibrationPattern: vibration ? VIBRATION_PATTERN : undefined,
  });
  return { channelId };
}

const shouldSkipNotifications = () =>
  Platform.OS === "android" && isRunningInExpoGo();

let notificationsModulePromise: Promise<NotificationsModule | null> | null =
  null;

const getNotifications = async () => {
  if (Platform.OS === "web" || shouldSkipNotifications()) {
    return null;
  }

  notificationsModulePromise ??= import("expo-notifications")
    .then(async (Notifications) => {
      Notifications.setNotificationHandler({
        handleNotification: async (notification) => {
          const isIncoming =
            notification.request.content.categoryIdentifier ===
            INCOMING_CATEGORY;
          const isComplete =
            notification.request.content.data?.type === "transfer-complete";

          return {
            shouldShowAlert: true,
            // Android's selected channel controls sound and vibration independently.
            shouldPlaySound:
              (isIncoming || isComplete) &&
              (Platform.OS === "android" ||
                useAppStore.getState().notificationSound),
            shouldSetBadge: false,
            shouldShowBanner: true,
            shouldShowList: true,
          };
        },
      });

      await Notifications.setNotificationCategoryAsync(INCOMING_CATEGORY, [
        {
          identifier: "accept",
          buttonTitle: "Accept",
          options: { opensAppToForeground: false },
        },
        {
          identifier: "reject",
          buttonTitle: "Reject",
          options: {
            isDestructive: true,
            opensAppToForeground: false,
          },
        },
      ]);

      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("transfer-progress", {
          name: "Transfer Progress",
          importance: Notifications.AndroidImportance.LOW,
          showBadge: false,
        });
      }

      return Notifications;
    })
    .catch((error) => {
      notificationsModulePromise = null;
      throw error;
    });

  return notificationsModulePromise;
};

export const notificationService = {
  updateProgress: async (id: string, fileName: string, progress: number) => {
    const Notifications = await getNotifications();
    if (!Notifications) return;

    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: {
        title: `Beaming: ${fileName}`,
        body: `${Math.round(progress * 100)}% complete`,
        data: { id },
      },
      trigger:
        Platform.OS === "android" ? { channelId: "transfer-progress" } : null,
    });
  },

  showComplete: async (fileName: string) => {
    const { enableNotifications, notificationSound, notificationVibration } =
      useAppStore.getState();
    if (!enableNotifications) return;
    const Notifications = await getNotifications();
    if (!Notifications) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Transfer Complete",
        body: `${fileName} has been received successfully.`,
        sound: notificationSound ? "default" : false,
        data: { type: "transfer-complete" },
      },
      trigger: await getAlertTrigger(
        Notifications,
        notificationSound,
        notificationVibration,
      ),
    });
  },

  showIncomingTransferRequest: async (approval: IncomingApprovalRequest) => {
    const { enableNotifications, notificationSound, notificationVibration } =
      useAppStore.getState();
    if (!enableNotifications) return;
    const fileSummary =
      approval.fileNames.length > 1
        ? `${approval.fileNames.length} files`
        : (approval.fileNames[0] ?? "Unknown file");
    const title = "Incoming transfer";
    const body = `${approval.fromDevice.name} wants to send ${fileSummary} (${formatBytes(approval.sizeBytes)})`;

    // For Android, prefer the native notification with broadcast actions so
    // notification actions can be handled without launching the JS app.
    if (Platform.OS === "android") {
      const delivered = await nativeCrossBeam.showIncomingNotification(
        approval.transferId,
        title,
        body,
        notificationSound,
        notificationVibration,
      );
      if (delivered) return;
    }

    const Notifications = await getNotifications();
    if (!Notifications) return;

    await Notifications.scheduleNotificationAsync({
      identifier: `incoming-${approval.transferId}`,
      content: {
        title,
        body,
        sound: notificationSound ? "default" : false,
        categoryIdentifier: INCOMING_CATEGORY,
        data: {
          type: "incoming-transfer",
          transferId: approval.transferId,
          approvalId: approval.id,
        },
      },
      trigger: await getAlertTrigger(
        Notifications,
        notificationSound,
        notificationVibration,
      ),
    });
  },

  dismissIncomingTransferRequest: async (transferId: string) => {
    if (Platform.OS === "android") {
      await nativeCrossBeam.dismissIncomingNotification(transferId);
    }

    const Notifications = await getNotifications();
    if (!Notifications) return;
    await Notifications.dismissNotificationAsync(`incoming-${transferId}`);
  },

  requestPermissions: async () => {
    const Notifications = await getNotifications();
    if (!Notifications) return false;

    const { status } = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
    return status === "granted";
  },

  addResponseListener: (
    listener: (event: {
      transferId: string;
      approvalId?: string;
      action: "accept" | "reject" | "open";
    }) => void,
  ): (() => void) | null => {
    if (Platform.OS === "web" || shouldSkipNotifications()) return null;

    let subscription: { remove: () => void } | null = null;
    let cancelled = false;

    void getNotifications()
      .then((Notifications) => {
        if (!Notifications || cancelled) return;
        subscription = Notifications.addNotificationResponseReceivedListener(
          (response) => {
            const data = response.notification.request.content.data as {
              type?: string;
              transferId?: string;
              approvalId?: string;
            };
            if (data.type !== "incoming-transfer" || !data.transferId) return;

            const actionId = response.actionIdentifier;
            if (actionId === "accept") {
              listener({
                transferId: data.transferId,
                approvalId: data.approvalId,
                action: "accept",
              });
              return;
            }
            if (actionId === "reject") {
              listener({
                transferId: data.transferId,
                approvalId: data.approvalId,
                action: "reject",
              });
              return;
            }

            listener({
              transferId: data.transferId,
              approvalId: data.approvalId,
              action: "open",
            });
          },
        );
      })
      .catch((error) =>
        console.warn("[Notification] Could not subscribe:", error),
      );

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  },
};
