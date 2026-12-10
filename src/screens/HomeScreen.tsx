import { useLanguage } from "@/i18n/useLanguage";
import { Message } from "@/i18n/Message";
import React from "react";
import Animated, {
  FadeInDown,
  FadeOutUp,
  LinearTransition,
  ReduceMotion,
} from "react-native-reanimated";
import { MOTION, useMotion } from "@/theme/motion";
import {
  Alert,
  AppState,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import {
  Camera,
  ChevronRight,
  FolderOpen,
  FileText,
  Download,
  History,
  Laptop,
  Plus,
  RefreshCcw,
  Send,
  Settings,
  Smartphone,
  Tv,
  X,
} from "lucide-react-native";

import { FocusablePressable } from "@/components/FocusablePressable";
import { GlassCard } from "@/components/GlassCard";
import { CrossBeamWordmark } from "@/components/CrossBeamLogo";
import {
  CrossBeamActivity,
  TransferActivity,
} from "@/components/CrossBeamActivity";
import { useTheme } from "@/hooks/useTheme";
import { formatSize } from "@/services/transferService";
import { RADIUS, SPACING } from "@/theme/colors";
import { Device, SelectedFile, TransferJob } from "@/types/domain";
import { isActiveTransfer } from "@/utils/transferProgress";
import { deviceReadinessLabel } from "@/utils/deviceReadiness";
import { transferPhaseLabel } from "@/utils/transferCopy";
import { getTransferHistory } from "@/store/database";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { useAppStore } from "@/store";
import { reportTvActivity, subscribeTvActivity } from "@/utils/tvActivity";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { useAlwaysReady } from "@/hooks/useAlwaysReady";
import * as FileSystem from "expo-file-system/legacy";

const TV_QR_IDLE_MS = 5 * 60 * 1000;

const TvPairingPanel = React.lazy(() =>
  import("./QRPairingScreen").then(({ DevicePairingCode }) => ({
    default: DevicePairingCode,
  })),
);

type Props = {
  devices: Device[];
  transfers: TransferJob[];
  transferError?: string | null;
  selectedFiles: SelectedFile[];
  onStartDiscovery: () => void;
  onToggleDiscovery?: () => void;
  discoveryToggleLocked?: boolean;
  onPickFiles: () => void;
  onStartTransfer: (deviceId?: string) => void;
  onOpenScanner: () => void;
  onGoToTab: (tab: string) => void;
  onClearFiles: () => void;
  onCancelTransfer: (id: string) => void;
  transferStatus?: string | null;
  isSending?: boolean;
  isRefreshing?: boolean;
  discoveryEnabled?: boolean;
  discoveryStatus?: string;
  discoveryError?: string | null;
  nearbyAccessMissing?: boolean;
  onEnableReceiving: () => void;
  incomingApprovalPending?: boolean;
  onCreateClipboardBeam?: (text: string) => void;
  onSaveCollection?: () => void;
  receiverDeviceName?: string;
  preferTVHistoryControl?: boolean;
};

const DeviceIcon = ({ platform }: { platform: string }) => {
  if (platform === "android-tv") return <Tv size={20} color="#FFF" />;
  if (platform === "laptop" || platform === "web") {
    return <Laptop size={20} color="#FFF" />;
  }
  return <Smartphone size={20} color="#FFF" />;
};

function HomeScreenImpl({
  devices,
  transfers,
  transferError,
  transferStatus,
  isSending,
  selectedFiles,
  onStartDiscovery,
  onToggleDiscovery,
  discoveryToggleLocked = false,
  onPickFiles,
  onStartTransfer,
  onOpenScanner,
  onGoToTab,
  onClearFiles,
  onCancelTransfer,
  isRefreshing,
  discoveryEnabled = false,
  discoveryStatus,
  discoveryError,
  nearbyAccessMissing = false,
  onEnableReceiving,
  incomingApprovalPending = false,
  receiverDeviceName = "Android TV",
  preferTVHistoryControl,
}: Props) {
  const { colors, isDark } = useTheme();
  const { t, count } = useLanguage();
  const alwaysReady = useAlwaysReady();
  const { reduceMotion } = useMotion();
  const tvReceiptTimeout = useAppStore((state) => state.tvReceiptTimeout);
  const tvShowPairingQr = useAppStore((state) => state.tvShowPairingQr);
  const [showQrOnce, setShowQrOnce] = React.useState(false);
  const [qrIdleHidden, setQrIdleHidden] = React.useState(false);
  React.useEffect(() => {
    setShowQrOnce(false);
    setQrIdleHidden(false);
  }, [tvShowPairingQr]);
  const qrVisible = (tvShowPairingQr || showQrOnce) && !qrIdleHidden;
  const revealQr = () => {
    setQrIdleHidden(false);
    setShowQrOnce(true);
  };
  const hideQr = () => {
    setShowQrOnce(false);
    setQrIdleHidden(true);
  };
  const isAndroid = Platform.OS === "android";
  const hasFiles = selectedFiles.length > 0;
  const activeTransfers = transfers.filter((job) =>
    isActiveTransfer(job.status),
  );
  const incomingTransfer = Platform.isTV
    ? activeTransfers.find((job) => job.toDeviceName === "This Device")
    : undefined;
  const [minimizedIncomingTransferId, setMinimizedIncomingTransferId] =
    React.useState<string | null>(null);
  React.useEffect(() => {
    if (!incomingTransfer) {
      setMinimizedIncomingTransferId(null);
    } else if (
      minimizedIncomingTransferId &&
      minimizedIncomingTransferId !== incomingTransfer.id
    ) {
      setMinimizedIncomingTransferId(null);
    }
  }, [incomingTransfer?.id, minimizedIncomingTransferId]);
  const incomingTransferMinimized =
    Boolean(incomingTransfer) &&
    minimizedIncomingTransferId === incomingTransfer?.id;
  const receiving =
    activeTransfers.some((job) => job.toDeviceName === "This Device") ||
    incomingApprovalPending;
  React.useEffect(() => {
    if (!Platform.isTV || !qrVisible || receiving) return;
    let timer: ReturnType<typeof setTimeout>;
    let deadline = Date.now() + TV_QR_IDLE_MS;
    const expire = () => {
      setQrIdleHidden(true);
      setShowQrOnce(false);
    };
    const schedule = () => {
      clearTimeout(timer);
      const remaining = deadline - Date.now();
      if (remaining <= 0) expire();
      else timer = setTimeout(expire, remaining);
    };
    const reset = () => {
      deadline = Date.now() + TV_QR_IDLE_MS;
      schedule();
    };
    const unsubscribe = subscribeTvActivity(reset);
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") schedule();
    });
    schedule();
    return () => {
      clearTimeout(timer);
      unsubscribe();
      appState.remove();
    };
  }, [qrVisible, receiving]);
  const [storedRecent, setStoredRecent] = React.useState<TransferJob[]>([]);
  const [recentNow, setRecentNow] = React.useState(Date.now);
  React.useEffect(() => {
    if (!Platform.isTV) return;
    let mounted = true;
    void getTransferHistory(3)
      .then((jobs) => {
        if (mounted) setStoredRecent(jobs);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const recentReceived = Platform.isTV
    ? [
        ...transfers,
        ...storedRecent.filter(
          (job) => !transfers.some((live) => live.id === job.id),
        ),
      ]
        .filter(
          (job) =>
            job.toDeviceName === "This Device" &&
            job.status === "completed" &&
            job.fileResults?.some(
              (file) => file.status === "completed" && file.savedUri,
            ) &&
            job.updatedAt + tvReceiptTimeout * 1000 >
              Math.max(recentNow, Date.now()),
        )
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 3)
    : [];
  const nextExpiry = recentReceived.length
    ? Math.min(
        ...recentReceived.map((job) => job.updatedAt + tvReceiptTimeout * 1000),
      )
    : null;
  React.useEffect(() => {
    if (nextExpiry === null) return;
    const timer = setTimeout(
      () => setRecentNow(Date.now()),
      Math.max(0, nextExpiry - Date.now()) + 20,
    );
    return () => clearTimeout(timer);
  }, [nextExpiry]);
  const openRecentFile = async (uri: string, mimeType?: string) => {
    try {
      const fileUri = uri.startsWith("/") ? `file://${uri}` : uri;
      const contentUri = fileUri.startsWith("content://")
        ? fileUri
        : await FileSystem.getContentUriAsync(fileUri);
      await nativeCrossBeam.openTransferFile(contentUri, mimeType);
    } catch {
      Alert.alert(
        t("Couldn't open file"),
        t("Use History or a compatible file viewer."),
      );
    }
  };
  const openRecentFolder = async (uri: string) => {
    try {
      await nativeCrossBeam.openReceivedDirectory(uri);
    } catch {
      Alert.alert(
        t("Couldn't open folder"),
        t(
          "Open a file manager and browse Download/CrossBeam. Some TVs do not include a file manager.",
        ),
      );
    }
  };
  const totalSelectedBytes = selectedFiles.reduce(
    (total, file) => total + file.sizeBytes,
    0,
  );
  return (
    <>
      <ScrollView
        style={S.container}
        onTouchStart={Platform.isTV ? reportTvActivity : undefined}
        scrollEnabled={!Platform.isTV}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: Platform.isTV ? 0 : isAndroid ? SPACING.md : 100,
        }}
      >
        {incomingTransfer && incomingTransferMinimized && (
          <FocusablePressable
            accessibilityRole="button"
            accessibilityLabel={t("Show incoming transfer progress")}
            onPress={() => setMinimizedIncomingTransferId(null)}
            hasTVPreferredFocus
            style={[
              S.tvIncomingMiniCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderAccent,
              },
            ]}
          >
            <TransferActivity job={incomingTransfer} size={28} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text
                style={[S.tvIncomingMiniTitle, { color: colors.textPrimary }]}
              >
                {t("Receiving files")} · {incomingTransfer.progress}%
              </Text>
              <Text
                numberOfLines={1}
                style={[S.tvIncomingMiniSub, { color: colors.textSecondary }]}
              >
                {incomingTransfer.fileNames[0] ?? t("Incoming files")}
              </Text>
              <View
                style={[
                  S.tvIncomingProgressTrack,
                  { backgroundColor: colors.surfaceHover },
                ]}
                accessibilityRole="progressbar"
                accessibilityValue={{
                  min: 0,
                  max: 100,
                  now: incomingTransfer.progress,
                }}
              >
                <View
                  style={[
                    S.tvIncomingProgressFill,
                    {
                      width: `${incomingTransfer.progress}%`,
                      backgroundColor: colors.accent,
                    },
                  ]}
                />
              </View>
            </View>
            <ChevronRight size={24} color={colors.accent} />
          </FocusablePressable>
        )}
        {Platform.isTV && (
          <React.Suspense
            fallback={
              <View
                style={{
                  minHeight: 280,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 14,
                  paddingVertical: SPACING.xl,
                }}
                accessibilityRole="progressbar"
                accessibilityLabel={t("Loading pairing code")}
                accessibilityState={{ busy: true }}
              >
                <CrossBeamActivity size={96} />
                <CrossBeamWordmark width={180} />
                <Text
                  accessibilityLiveRegion="polite"
                  style={{
                    color: colors.textSecondary,
                    textAlign: "center",
                    fontSize: 14,
                  }}
                >
                  {t("Preparing pairing code…")}
                </Text>
              </View>
            }
          >
            <TvPairingPanel
              hidden={!qrVisible}
              receivingStatus={
                activeTransfers.some(
                  (job) => job.toDeviceName === "This Device",
                )
                  ? "Receiving files"
                  : alwaysReady.running
                    ? "Always Ready · Active"
                    : "Ready to receive"
              }
              footer={
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}
                >
                  <FocusablePressable
                    hasTVPreferredFocus={preferTVHistoryControl}
                    onPress={() => onGoToTab("history")}
                    style={[S.approvalBtn, { backgroundColor: colors.accent }]}
                  >
                    <Message style={S.approvalBtnText} message="Recent files" />
                  </FocusablePressable>
                  <FocusablePressable
                    accessibilityLabel={t(
                      qrVisible ? "Hide pairing code" : "Show pairing code",
                    )}
                    onPress={qrVisible ? hideQr : revealQr}
                    style={[
                      S.approvalBtn,
                      {
                        backgroundColor: colors.surfaceHover,
                        minWidth: 110,
                        alignItems: "center",
                      },
                    ]}
                  >
                    <Message
                      style={{ color: colors.textPrimary, fontSize: 18 }}
                      message={qrVisible ? "Hide code" : "Show code"}
                    />
                  </FocusablePressable>
                </View>
              }
            />
          </React.Suspense>
        )}
        {!Platform.isTV && recentReceived.length > 0 && (
          <Animated.View
            exiting={reduceMotion ? undefined : FadeOutUp.duration(MOTION.fade)}
            layout={
              reduceMotion
                ? undefined
                : LinearTransition.duration(MOTION.layout)
            }
          >
            <GlassCard style={S.tvStatusCard} accentBorder>
              <Text style={[S.tvStatusTitle, { color: colors.textPrimary }]}>
                {t("Recently received on {device}", {
                  device: receiverDeviceName,
                })}
              </Text>
              {recentReceived.flatMap((job) =>
                (job.fileResults ?? [])
                  .filter(
                    (file) => file.status === "completed" && file.savedUri,
                  )
                  .map((file, index) => (
                    <View
                      key={job.id + ":" + index}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                      }}
                    >
                      <Text
                        style={[
                          S.tvStatusSub,
                          { color: colors.textSecondary, flex: 1 },
                        ]}
                        numberOfLines={1}
                      >
                        {file.name}
                      </Text>
                      <FocusablePressable
                        accessibilityLabel={t("Open {filename}", {
                          filename: file.name,
                        })}
                        onPress={() =>
                          openRecentFile(file.savedUri!, file.mimeType)
                        }
                        style={[
                          S.approvalBtn,
                          {
                            backgroundColor: colors.accent,
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 6,
                          },
                        ]}
                      >
                        <FileText size={16} color="#FFFFFF" />
                        <Message style={S.approvalBtnText} message="Open" />
                      </FocusablePressable>
                      <FocusablePressable
                        accessibilityLabel={t("Open folder for {filename}", {
                          filename: file.name,
                        })}
                        onPress={() => openRecentFolder(file.savedUri!)}
                        style={[
                          S.approvalBtn,
                          {
                            backgroundColor: colors.surfaceHover,
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 6,
                          },
                        ]}
                      >
                        <FolderOpen size={16} color={colors.accentLight} />
                        <Message
                          style={{
                            color: colors.textPrimary,
                            fontWeight: "700",
                          }}
                          message="Open folder"
                        />
                      </FocusablePressable>
                    </View>
                  )),
              )}
            </GlassCard>
          </Animated.View>
        )}

        <View style={S.actionHub}>
          {!Platform.isTV && !isAndroid && (
            <GlassCard>
              <View style={S.sectionHeader}>
                <View style={S.approvalCopy}>
                  <Text
                    style={[S.selectionTitle, { color: colors.textPrimary }]}
                  >
                    {discoveryEnabled
                      ? t("Nearby sharing is on")
                      : t("Receive a file")}
                  </Text>
                  <Text
                    style={[S.selectionSub, { color: colors.textSecondary }]}
                  >
                    {discoveryEnabled
                      ? discoveryStatus
                        ? t(discoveryStatus)
                        : undefined
                      : t("Make this device discoverable to nearby senders.")}
                  </Text>
                </View>
                {!discoveryEnabled && (
                  <FocusablePressable
                    onPress={onEnableReceiving}
                    style={S.approvalBtn}
                  >
                    <Text style={{ color: colors.accent }}>{t("Enable")}</Text>
                  </FocusablePressable>
                )}
              </View>
            </GlassCard>
          )}
          <View style={S.mainButtons}>
            {!Platform.isTV && (
              <FocusablePressable
                onPress={onPickFiles}
                style={[S.bigBtn, { backgroundColor: colors.accent }]}
              >
                <View style={S.btnIcon}>
                  <Plus size={32} color="#FFF" strokeWidth={2.5} />
                </View>
                <Text style={S.btnLabel}>
                  {isAndroid ? t("Send") : t("Send Files")}
                </Text>
              </FocusablePressable>
            )}

            <FocusablePressable
              onPress={isAndroid ? onEnableReceiving : onOpenScanner}
              style={[
                S.bigBtn,
                {
                  backgroundColor: colors.surfaceHover,
                  borderWidth: isDark ? 1 : StyleSheet.hairlineWidth,
                  borderColor: isDark ? colors.borderStrong : colors.border,
                },
                Platform.isTV && { display: "none" },
              ]}
            >
              <View style={S.btnIcon}>
                {isAndroid ? (
                  <Download size={32} color={colors.textPrimary} />
                ) : (
                  <Camera
                    size={32}
                    color={colors.textPrimary}
                    strokeWidth={2}
                  />
                )}
              </View>
              <Text style={[S.btnLabel, { color: colors.textPrimary }]}>
                {isAndroid ? t("Receive") : t("Scan code")}
              </Text>
            </FocusablePressable>
          </View>
          {isAndroid &&
            !Platform.isTV &&
            discoveryEnabled &&
            devices.length > 0 && (
              <Text style={[S.selectionSub, { color: colors.textSecondary }]}>
                {discoveryStatus ? t(discoveryStatus) : undefined}
              </Text>
            )}

          {hasFiles && (
            <Animated.View
              entering={
                reduceMotion
                  ? undefined
                  : FadeInDown.duration(MOTION.reveal).reduceMotion(
                      ReduceMotion.System,
                    )
              }
              exiting={
                reduceMotion
                  ? undefined
                  : FadeOutUp.duration(MOTION.fade).reduceMotion(
                      ReduceMotion.System,
                    )
              }
              layout={
                reduceMotion
                  ? undefined
                  : LinearTransition.duration(MOTION.layout)
              }
            >
              <GlassCard style={S.selectionCard} accentBorder>
                <View style={S.selectionHeader}>
                  <Text
                    style={[S.selectionTitle, { color: colors.textPrimary }]}
                  >
                    {count(
                      "{count} items ready",
                      selectedFiles.length,
                      {},
                      "{count} item ready",
                    )}
                  </Text>
                  <FocusablePressable
                    accessibilityLabel={t("Clear selected files")}
                    onPress={onClearFiles}
                  >
                    <X size={18} color={colors.error} />
                  </FocusablePressable>
                </View>
                <Text style={[S.selectionSub, { color: colors.textSecondary }]}>
                  {t("{size} total", { size: formatSize(totalSelectedBytes) })}
                </Text>
                <FocusablePressable
                  onPress={() => onStartTransfer()}
                  disabled={isSending}
                  style={[
                    S.sendNowBtn,
                    { backgroundColor: colors.success },
                    isSending && { opacity: 0.75 },
                  ]}
                >
                  {isSending ? (
                    <CrossBeamActivity size={22} />
                  ) : (
                    <Send size={18} color="#FFF" />
                  )}
                  <Text style={S.sendNowText}>
                    {isSending ? t("Sending...") : t("Send Now")}
                  </Text>
                </FocusablePressable>
              </GlassCard>
            </Animated.View>
          )}

          {transferStatus &&
            !transferError &&
            (!isAndroid || activeTransfers.length === 0) && (
              <GlassCard animate style={S.transferStatusCard} accentBorder>
                <Text style={[S.transferStatusText, { color: colors.accent }]}>
                  {t(transferStatus)}
                </Text>
              </GlassCard>
            )}

          {transferError && (
            <GlassCard animate padding={SPACING.sm} style={S.transferErrorCard}>
              <Text
                accessibilityLiveRegion="polite"
                style={[S.transferErrorText, { color: colors.textPrimary }]}
              >
                {t(transferError)}
              </Text>
            </GlassCard>
          )}
        </View>

        {(!Platform.isTV || hasFiles) && (
          <View style={S.section}>
            <View style={S.sectionHeader}>
              <Text style={[S.sectionTitle, { color: colors.textPrimary }]}>
                {t("Nearby devices")}
              </Text>
              {!Platform.isTV && onToggleDiscovery ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: SPACING.sm,
                  }}
                >
                  <Text style={[S.actionLink, { color: colors.textSecondary }]}>
                    {isRefreshing
                      ? t("Updating…")
                      : discoveryEnabled
                        ? t("Discovery on")
                        : discoveryError
                          ? t("Discovery failed")
                          : t("Discovery off")}
                  </Text>
                  <Switch
                    accessibilityLabel={t("Nearby device discovery")}
                    value={discoveryEnabled}
                    disabled={discoveryToggleLocked || isRefreshing}
                    onValueChange={onToggleDiscovery}
                    trackColor={{
                      false: colors.borderStrong,
                      true: colors.accent,
                    }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              ) : (
                <FocusablePressable
                  onPress={onStartDiscovery}
                  disabled={isRefreshing}
                  accessibilityState={{ busy: isRefreshing }}
                >
                  <Text style={[S.actionLink, { color: colors.accent }]}>
                    {isRefreshing
                      ? t("Searching…")
                      : discoveryEnabled
                        ? t("Search again")
                        : t("Find devices")}
                  </Text>
                </FocusablePressable>
              )}
            </View>

            {!Platform.isTV &&
              !isRefreshing &&
              (discoveryError || (discoveryEnabled && nearbyAccessMissing)) && (
                <View
                  accessibilityLiveRegion="polite"
                  style={{ gap: 8, paddingVertical: 4 }}
                >
                  <Text
                    style={{
                      color: discoveryError
                        ? colors.error
                        : colors.textSecondary,
                      fontSize: 13,
                    }}
                  >
                    {discoveryError ??
                      t(
                        "Nearby access is limited. Allow permissions for full discovery.",
                      )}
                  </Text>
                  <FocusablePressable onPress={onStartDiscovery}>
                    <Text style={[S.actionLink, { color: colors.accent }]}>
                      {nearbyAccessMissing
                        ? t("Allow nearby access / retry")
                        : t("Retry discovery")}
                    </Text>
                  </FocusablePressable>
                </View>
              )}
            {devices.length === 0 ? (
              <GlassCard style={S.emptyCard}>
                <View style={S.emptyContent}>
                  <Text style={[S.emptyText, { color: colors.textSecondary }]}>
                    {isRefreshing
                      ? t("Keep CrossBeam open on both devices.")
                      : !discoveryEnabled && onToggleDiscovery && !Platform.isTV
                        ? discoveryError
                          ? t("Nearby discovery could not start.")
                          : t(
                              "Discovery is off. Turn it on to find nearby devices.",
                            )
                        : t(
                            discoveryStatus ??
                              "Find a device to start sharing.",
                          )}
                  </Text>
                  {!discoveryEnabled &&
                    (!onToggleDiscovery || Platform.isTV) && (
                      <FocusablePressable
                        onPress={onStartDiscovery}
                        style={[
                          S.emptyButton,
                          { backgroundColor: colors.accent },
                        ]}
                      >
                        <RefreshCcw size={14} color="#FFFFFF" strokeWidth={4} />
                        <Text style={S.emptyButtonText}>
                          {t("Find devices")}
                        </Text>
                      </FocusablePressable>
                    )}
                </View>
              </GlassCard>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={S.deviceList}
              >
                {devices.map((device) => (
                  <Animated.View
                    key={device.id}
                    entering={
                      reduceMotion
                        ? undefined
                        : FadeInDown.duration(MOTION.reveal)
                    }
                    exiting={
                      reduceMotion ? undefined : FadeOutUp.duration(MOTION.fade)
                    }
                    layout={
                      reduceMotion
                        ? undefined
                        : LinearTransition.duration(MOTION.layout)
                    }
                  >
                    <FocusablePressable
                      disabled={Platform.isTV && !hasFiles}
                      onPress={() => onStartTransfer(device.id)}
                      style={S.deviceCard}
                    >
                      <View
                        style={[
                          S.deviceAvatar,
                          { backgroundColor: colors.accent },
                        ]}
                      >
                        {device.profilePhoto ? (
                          <ProfileAvatar
                            photoBase64={device.profilePhoto}
                            name={device.name}
                            size={48}
                          />
                        ) : (
                          <DeviceIcon platform={device.platform} />
                        )}
                      </View>
                      <Text
                        style={[S.deviceName, { color: colors.textPrimary }]}
                        numberOfLines={1}
                      >
                        {device.name}
                      </Text>
                      <Text
                        style={[S.deviceStatus, { color: colors.textMuted }]}
                      >
                        {isAndroid
                          ? t(deviceReadinessLabel(device))
                          : (device.statusMessage ??
                            (device.isTransferReady
                              ? "Ready"
                              : device.availability === "connecting"
                                ? "Connecting"
                                : device.connection === "wifi-direct"
                                  ? "Tap to connect"
                                  : "Discovery only"))}
                      </Text>
                    </FocusablePressable>
                  </Animated.View>
                ))}
              </ScrollView>
            )}
          </View>
        )}

        {!isAndroid && activeTransfers.length > 0 && (
          <View style={S.section}>
            <Text style={[S.sectionTitle, { color: colors.textPrimary }]}>
              {t("Active transfers")}
            </Text>
            {activeTransfers.map((job) => (
              <GlassCard key={job.id} style={S.jobCard}>
                <View style={S.jobInfo}>
                  <TransferActivity job={job} size={23} />
                  <Text
                    style={[S.jobName, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {job.fileNames[0] || t("Incoming files")}
                  </Text>
                  <Text style={[S.jobProgress, { color: colors.accent }]}>
                    {t(transferPhaseLabel(job))}
                  </Text>
                </View>
                <Text style={{ color: colors.textSecondary }}>
                  {job.fromDeviceName === "This Device"
                    ? t("To {device}", { device: job.toDeviceName })
                    : t("From {device}", { device: job.fromDeviceName })}
                </Text>
                <View
                  style={[
                    S.progressTrack,
                    !isDark && { backgroundColor: colors.surfaceHover },
                  ]}
                  accessibilityRole="progressbar"
                  accessibilityValue={{ min: 0, max: 100, now: job.progress }}
                >
                  <View
                    style={[
                      S.progressFill,
                      {
                        width: `${job.progress}%`,
                        backgroundColor: colors.accent,
                      },
                    ]}
                  />
                </View>
                {job.status !== "queued" && (
                  <FocusablePressable
                    accessibilityLabel={
                      job.fileNames[0]
                        ? t("Cancel {filename}", { filename: job.fileNames[0] })
                        : t("Cancel transfer")
                    }
                    onPress={() => onCancelTransfer(job.id)}
                    style={S.approvalBtn}
                  >
                    <Text style={{ color: colors.error }}>
                      {t("Cancel transfer")}
                    </Text>
                  </FocusablePressable>
                )}
              </GlassCard>
            ))}
          </View>
        )}

        {!isAndroid && (
          <View style={S.quickLinks}>
            <FocusablePressable
              onPress={() => onGoToTab("history")}
              style={S.linkItem}
            >
              <View
                style={[S.linkIcon, { backgroundColor: colors.surfaceHover }]}
              >
                <History size={20} color={colors.textPrimary} />
              </View>
              <Message
                style={[S.linkLabel, { color: colors.textSecondary }]}
                message="History"
              />
            </FocusablePressable>

            <FocusablePressable
              onPress={() => onGoToTab("settings")}
              style={S.linkItem}
            >
              <View
                style={[S.linkIcon, { backgroundColor: colors.surfaceHover }]}
              >
                <Settings size={20} color={colors.textPrimary} />
              </View>
              <Message
                style={[S.linkLabel, { color: colors.textSecondary }]}
                message="Settings"
              />
            </FocusablePressable>
          </View>
        )}
      </ScrollView>
      {incomingTransfer && !incomingTransferMinimized && (
        <Modal
          visible
          transparent
          animationType={reduceMotion ? "none" : "fade"}
          statusBarTranslucent
          onRequestClose={() =>
            setMinimizedIncomingTransferId(incomingTransfer.id)
          }
        >
          <View style={S.tvIncomingOverlay}>
            <View
              style={[
                S.tvIncomingModal,
                {
                  backgroundColor: colors.backgroundElevated,
                  borderColor: colors.borderAccent,
                },
              ]}
            >
              <View style={S.tvIncomingHeader}>
                <View
                  style={[
                    S.tvIncomingIcon,
                    { backgroundColor: `${colors.accent}20` },
                  ]}
                >
                  <TransferActivity job={incomingTransfer} size={48} />
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={[S.tvIncomingEyebrow, { color: colors.accent }]}>
                    {t("INCOMING TRANSFER")}
                  </Text>
                  <Text
                    style={[S.tvIncomingTitle, { color: colors.textPrimary }]}
                  >
                    {t("Receiving your files")}
                  </Text>
                  <Text
                    style={[
                      S.tvIncomingSubtitle,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {t("From {device}", {
                      device: incomingTransfer.fromDeviceName,
                    })}
                  </Text>
                </View>
              </View>

              <Text
                numberOfLines={2}
                style={[S.tvIncomingFileName, { color: colors.textPrimary }]}
              >
                {incomingTransfer.fileNames.length > 1
                  ? count(
                      "{count} files",
                      incomingTransfer.fileNames.length,
                      {},
                      "{count} file",
                    )
                  : (incomingTransfer.fileNames[0] ?? t("Incoming files"))}
              </Text>
              <View style={S.tvIncomingProgressMeta}>
                <Text style={[S.tvIncomingStatus, { color: colors.accent }]}>
                  {t(transferPhaseLabel(incomingTransfer))}
                </Text>
                <Text
                  style={[S.tvIncomingPercent, { color: colors.textPrimary }]}
                >
                  {incomingTransfer.progress}%
                </Text>
              </View>
              <View
                style={[
                  S.tvIncomingProgressTrack,
                  S.tvIncomingProgressTrackLarge,
                  { backgroundColor: colors.surfaceHover },
                ]}
                accessibilityRole="progressbar"
                accessibilityLabel={t("Transfer progress")}
                accessibilityValue={{
                  min: 0,
                  max: 100,
                  now: incomingTransfer.progress,
                }}
              >
                <View
                  style={[
                    S.tvIncomingProgressFill,
                    {
                      width: `${incomingTransfer.progress}%`,
                      backgroundColor: colors.accent,
                    },
                  ]}
                />
              </View>
              <Text
                style={[S.tvIncomingBytes, { color: colors.textSecondary }]}
              >
                {formatSize(incomingTransfer.bytesTransferred ?? 0)} /{" "}
                {formatSize(
                  incomingTransfer.totalBytes ?? incomingTransfer.sizeBytes,
                )}
              </Text>

              <View style={S.tvIncomingActions}>
                <FocusablePressable
                  hasTVPreferredFocus
                  onPress={() => {
                    setMinimizedIncomingTransferId(incomingTransfer.id);
                    onGoToTab("history");
                  }}
                  style={[
                    S.tvIncomingPrimaryAction,
                    { backgroundColor: colors.accent },
                  ]}
                >
                  <Message
                    style={S.tvIncomingPrimaryText}
                    message="Open transfers"
                  />
                  <ChevronRight size={22} color="#FFFFFF" />
                </FocusablePressable>
                <FocusablePressable
                  onPress={() =>
                    setMinimizedIncomingTransferId(incomingTransfer.id)
                  }
                  style={[
                    S.tvIncomingSecondaryAction,
                    {
                      backgroundColor: colors.surfaceHover,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Message
                    style={[
                      S.tvIncomingSecondaryText,
                      { color: colors.textPrimary },
                    ]}
                    message="Minimize"
                  />
                </FocusablePressable>
              </View>
              <Text style={[S.tvIncomingHint, { color: colors.textMuted }]}>
                {t("Your transfer will continue in the background.")}
              </Text>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

import { tvSize } from "@/theme/tv";

export const HomeScreen = React.memo(HomeScreenImpl);

const S = StyleSheet.create({
  container: { flex: 1, paddingTop: SPACING.md },
  tvIncomingMiniCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: SPACING.md,
    paddingHorizontal: 22,
    paddingVertical: 16,
    borderWidth: 1,
    borderRadius: RADIUS.lg,
  },
  tvIncomingMiniTitle: { fontSize: tvSize(15, 22), fontWeight: "900" },
  tvIncomingMiniSub: { fontSize: tvSize(12, 17), fontWeight: "600" },
  tvIncomingProgressTrack: {
    width: "100%",
    height: 6,
    borderRadius: 4,
    overflow: "hidden",
    direction: "ltr",
  },
  tvIncomingProgressFill: { height: "100%", borderRadius: 4 },
  tvIncomingOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 48,
    paddingVertical: 28,
    backgroundColor: "rgba(0,0,0,0.78)",
  },
  tvIncomingModal: {
    width: "100%",
    maxWidth: 760,
    borderWidth: 2,
    borderRadius: 28,
    paddingHorizontal: 42,
    paddingVertical: 36,
    gap: 22,
  },
  tvIncomingHeader: { flexDirection: "row", alignItems: "center", gap: 22 },
  tvIncomingIcon: {
    width: 82,
    height: 82,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  tvIncomingEyebrow: { fontSize: 13, fontWeight: "900", letterSpacing: 2 },
  tvIncomingTitle: { fontSize: 30, fontWeight: "900" },
  tvIncomingSubtitle: { fontSize: 17, fontWeight: "600" },
  tvIncomingFileName: { fontSize: 22, fontWeight: "800" },
  tvIncomingProgressMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tvIncomingStatus: { fontSize: 17, fontWeight: "800" },
  tvIncomingPercent: {
    fontSize: 26,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  tvIncomingProgressTrackLarge: { height: 12 },
  tvIncomingBytes: {
    fontSize: 14,
    fontWeight: "600",
    textAlign: "right",
    marginTop: -12,
  },
  tvIncomingActions: { flexDirection: "row", gap: 14, marginTop: 4 },
  tvIncomingPrimaryAction: {
    flex: 1,
    minHeight: 64,
    borderRadius: RADIUS.md,
    paddingHorizontal: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  tvIncomingPrimaryText: { color: "#FFFFFF", fontSize: 18, fontWeight: "900" },
  tvIncomingSecondaryAction: {
    minWidth: 180,
    minHeight: 64,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 22,
  },
  tvIncomingSecondaryText: { fontSize: 18, fontWeight: "800" },
  tvIncomingHint: { fontSize: 13, textAlign: "center", fontWeight: "600" },

  tvStatusCard: { marginBottom: SPACING.xl, paddingVertical: SPACING.lg },
  tvStatusTitle: { fontSize: 24, fontWeight: "900" },
  tvStatusSub: { fontSize: 18, fontWeight: "600", marginTop: 4 },

  platformCard: { gap: SPACING.md, marginBottom: SPACING.xl },
  platformHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
  },
  platformIcon: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  platformCopy: { flex: 1, gap: 3 },
  platformTitle: { fontSize: 16, fontWeight: "900" },
  platformSub: { fontSize: 12, lineHeight: 17, fontWeight: "600" },
  livePill: {
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 5,
  },
  livePillText: { fontSize: 10, fontWeight: "900", letterSpacing: 0.8 },
  capabilityRow: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.xs },
  capabilityChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
  },
  capabilityText: { fontSize: 11, fontWeight: "800" },
  discoveryActions: {
    flexDirection: "row",
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  discoveryPrimary: {
    minHeight: 46,
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.xs,
  },
  discoveryPrimaryText: { fontSize: 13, fontWeight: "900" },
  discoverySecondary: {
    minHeight: 46,
    minWidth: 130,
    paddingHorizontal: SPACING.lg,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.xs,
  },
  discoverySecondaryText: { fontSize: 13, fontWeight: "900" },

  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  brandLabel: { fontSize: 15, fontWeight: "900" },

  actionHub: { gap: SPACING.md, marginBottom: SPACING.xl },
  mainButtons: { direction: "ltr", flexDirection: "row", gap: SPACING.md },
  bigBtn: {
    flex: 1,
    height: 140,
    borderRadius: RADIUS.lg,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  btnIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "rgba(255,255,255,0.15)",
    justifyContent: "center",
    alignItems: "center",
  },
  btnLabel: { fontSize: 16, fontWeight: "800", color: "#FFF" },

  selectionCard: { gap: 8 },
  selectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  selectionTitle: { fontSize: 16, fontWeight: "800" },
  selectionSub: { fontSize: 13, fontWeight: "600" },
  sendNowBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: RADIUS.md,
    marginTop: 8,
  },
  sendNowText: { color: "#FFF", fontWeight: "800", fontSize: 15 },
  saveCollectionBtn: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.xs,
    marginTop: SPACING.sm,
  },
  saveCollectionText: { fontSize: 13, fontWeight: "800" },
  transferStatusCard: {
    paddingVertical: SPACING.md,
  },
  transferStatusText: {
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
    lineHeight: 18,
  },
  transferErrorCard: {
    borderStyle: "dashed",
  },
  transferErrorText: {
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },

  clipboardCard: { gap: SPACING.md, marginBottom: SPACING.xl },
  clipboardInputWrap: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    minHeight: 84,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  clipboardInput: {
    minHeight: 60,
    fontSize: 14,
    fontWeight: "600",
    textAlignVertical: "top",
  },
  clipboardBtn: {
    height: 44,
    borderRadius: RADIUS.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.xs,
  },
  clipboardBtnText: { color: "#FFF", fontSize: 13, fontWeight: "900" },

  approvalCopy: { flex: 1 },
  approvalBtn: {
    minHeight: tvSize(38, 54),
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    alignItems: "center",
    justifyContent: "center",
  },
  approvalBtnText: {
    color: "#FFF",
    fontSize: tvSize(12, 18),
    fontWeight: "900",
  },

  section: { gap: SPACING.md, marginBottom: SPACING.xl },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: { fontSize: 18, fontWeight: "900" },
  actionLink: { fontSize: 14, fontWeight: "700" },
  emptyCard: {
    minHeight: 116,
    justifyContent: "center",
    alignItems: "center",
    borderStyle: "dashed",
  },
  emptyContent: { alignItems: "center", gap: SPACING.md },
  emptyText: { fontSize: 14, fontWeight: "600" },
  emptyButton: {
    minHeight: 40,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.xs,
  },
  emptyButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },

  deviceList: { marginHorizontal: -SPACING.xl, paddingHorizontal: SPACING.xl },
  deviceCard: {
    width: 100,
    alignItems: "center",
    gap: 6,
    marginEnd: SPACING.md,
  },
  deviceAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  deviceName: { fontSize: 13, fontWeight: "700", textAlign: "center" },
  deviceStatus: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "capitalize",
  },

  jobCard: { gap: 8, marginBottom: SPACING.sm },
  jobInfo: { flexDirection: "row", alignItems: "center", gap: SPACING.xs },
  jobName: { fontSize: 14, fontWeight: "700", flex: 1 },
  jobProgress: { fontSize: 14, fontWeight: "800" },
  progressTrack: {
    direction: "ltr",
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.1)",
    overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: 2 },

  quickLinks: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: SPACING.md,
  },
  linkItem: { alignItems: "center", gap: 8 },
  linkIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  linkLabel: { fontSize: 11, fontWeight: "700" },
});
