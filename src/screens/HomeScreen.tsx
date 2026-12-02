import React from "react";
import Animated, { FadeInDown, FadeOutUp, LinearTransition, ReduceMotion } from "react-native-reanimated";
import { MOTION, useMotion } from "@/theme/motion";
import { Alert, AppState, Platform, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import {
  Camera,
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
import { IncomingApprovalRequest } from "@/services/platformFeatureService";
import { deviceReadinessLabel } from "@/utils/deviceReadiness";
import { transferPhaseLabel } from "@/utils/transferCopy";
import { getTransferHistory } from "@/store/database";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { useAppStore } from "@/store";
import { reportTvActivity, subscribeTvActivity } from "@/utils/tvActivity";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import * as FileSystem from "expo-file-system/legacy";

const TV_QR_IDLE_MS = 5 * 60 * 1000;

const TvPairingPanel = React.lazy(() =>
  import("./QRPairingScreen").then(({ DevicePairingCode }) => ({
    default: DevicePairingCode,
  })),
);

const approvalStatusLabel: Record<IncomingApprovalRequest["status"], string> = {
  pending: "Waiting",
  accepted: "Accepted",
  rejected: "Declined",
  trusted: "Saved",
};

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
  approvals?: IncomingApprovalRequest[];
  onApprovalAction?: (
    id: string,
    action: "accepted" | "rejected" | "trusted",
  ) => void;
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

export function HomeScreen({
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
  approvals = [],
  onApprovalAction,
  receiverDeviceName = "Android TV",
  preferTVHistoryControl,
}: Props) {
  const { colors, isDark } = useTheme();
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
  const receiving = activeTransfers.some((job) => job.toDeviceName === "This Device") ||
    approvals.some((approval) => approval.status === "pending");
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
    void getTransferHistory(3).then((jobs) => {
      if (mounted) setStoredRecent(jobs);
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);
  const recentReceived = Platform.isTV ? [
    ...transfers,
    ...storedRecent.filter((job) => !transfers.some((live) => live.id === job.id)),
  ].filter((job) => job.toDeviceName === "This Device" &&
    job.status === "completed" &&
    job.fileResults?.some((file) => file.status === "completed" && file.savedUri) &&
    job.updatedAt + tvReceiptTimeout * 1000 > Math.max(recentNow, Date.now())
  ).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3) : [];
  const nextExpiry = recentReceived.length ? Math.min(...recentReceived.map((job) => job.updatedAt + tvReceiptTimeout * 1000)) : null;
  React.useEffect(() => {
    if (nextExpiry === null) return;
    const timer = setTimeout(() => setRecentNow(Date.now()), Math.max(0, nextExpiry - Date.now()) + 20);
    return () => clearTimeout(timer);
  }, [nextExpiry]);
  const openRecentFile = async (uri: string, mimeType?: string) => {
    try {
      const fileUri = uri.startsWith("/") ? `file://${uri}` : uri;
      const contentUri = fileUri.startsWith("content://") ? fileUri : await FileSystem.getContentUriAsync(fileUri);
      await nativeCrossBeam.openTransferFile(contentUri, mimeType);
    } catch {
      Alert.alert("Couldn't open file", "Use History or a compatible file viewer.");
    }
  };
  const openRecentFolder = async (uri: string) => {
    try {
      await nativeCrossBeam.openReceivedDirectory(uri);
    } catch {
      Alert.alert("Couldn't open folder", "Open a file manager and browse Download/CrossBeam. Some TVs do not include a file manager.");
    }
  };
  const pendingApprovals = approvals.filter(
    (approval) => approval.status === "pending",
  );
  const totalSelectedBytes = selectedFiles.reduce(
    (total, file) => total + file.sizeBytes,
    0,
  );
  return (
    <ScrollView
      style={S.container}
      onTouchStart={Platform.isTV ? reportTvActivity : undefined}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: isAndroid ? SPACING.md : 100 }}
    >
      {Platform.isTV && qrVisible && (
        <React.Suspense
          fallback={
            <View style={{ minHeight: 280, alignItems: "center", justifyContent: "center", gap: 14, paddingVertical: SPACING.xl }} accessibilityRole="progressbar" accessibilityLabel="Loading pairing code" accessibilityState={{ busy: true }}>
              <CrossBeamActivity size={96} />
              <CrossBeamWordmark width={180} />
              <Text accessibilityLiveRegion="polite" style={{ color: colors.textSecondary, textAlign: "center", fontSize: 14 }}>
                Preparing pairing code…
              </Text>
            </View>
          }
        >
          <TvPairingPanel
            receivingStatus={
              activeTransfers.some((job) => job.toDeviceName === "This Device")
                ? "Receiving files"
                : "Ready to receive"
            }
            footer={
              <View style={{ flexDirection: "row", gap: 12 }}>
              <FocusablePressable
                hasTVPreferredFocus={preferTVHistoryControl}
                onPress={() => onGoToTab("history")}
                style={[S.approvalBtn, { backgroundColor: colors.accent }]}
              >
                <Text style={S.approvalBtnText}>Recent files</Text>
              </FocusablePressable>
              <FocusablePressable onPress={hideQr} style={[S.approvalBtn, { backgroundColor: colors.surfaceHover }]}><Text style={{ color: colors.textPrimary }}>Hide code</Text></FocusablePressable>
              </View>
            }
          />
        </React.Suspense>
      )}
      {Platform.isTV && !qrVisible && (
        <GlassCard style={S.tvStatusCard}>
          <Text style={[S.tvStatusTitle, { color: colors.textPrimary }]}>Receive on this TV</Text>
          <Text style={[S.tvStatusSub, { color: colors.textSecondary }]}>{qrIdleHidden ? "Pairing code is hidden to reduce idle screen usage. Nearby sharing remains available." : "Pairing code is hidden. Nearby sharing remains available."}</Text>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <FocusablePressable hasTVPreferredFocus={preferTVHistoryControl} onPress={revealQr} style={[S.approvalBtn, { backgroundColor: colors.accent }]}><Text style={S.approvalBtnText}>Show pairing code</Text></FocusablePressable>
            <FocusablePressable onPress={() => onGoToTab("history")} style={[S.approvalBtn, { backgroundColor: colors.surfaceHover }]}><Text style={{ color: colors.textPrimary }}>Recent files</Text></FocusablePressable>
          </View>
        </GlassCard>
      )}
      {Platform.isTV && recentReceived.length > 0 && (
        <Animated.View exiting={reduceMotion ? undefined : FadeOutUp.duration(MOTION.fade)} layout={reduceMotion ? undefined : LinearTransition.duration(MOTION.layout)}>
          <GlassCard style={S.tvStatusCard} accentBorder>
            <Text style={[S.tvStatusTitle, { color: colors.textPrimary }]}>Recently received on {receiverDeviceName}</Text>
            {recentReceived.flatMap((job) => (job.fileResults ?? []).filter((file) => file.status === "completed" && file.savedUri).map((file, index) => (
              <View key={job.id + ":" + index} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Text style={[S.tvStatusSub, { color: colors.textSecondary, flex: 1 }]} numberOfLines={1}>{file.name}</Text>
                <FocusablePressable accessibilityLabel={`Open ${file.name}`} onPress={() => openRecentFile(file.savedUri!, file.mimeType)}
                  style={[S.approvalBtn, { backgroundColor: colors.accent, flexDirection: "row", alignItems: "center", gap: 6 }]}>
                  <FileText size={16} color="#FFFFFF" /><Text style={S.approvalBtnText}>Open</Text>
                </FocusablePressable>
                <FocusablePressable accessibilityLabel={`Open folder for ${file.name}`} onPress={() => openRecentFolder(file.savedUri!)}
                  style={[S.approvalBtn, { backgroundColor: colors.surfaceHover, flexDirection: "row", alignItems: "center", gap: 6 }]}>
                  <FolderOpen size={16} color={colors.accentLight} /><Text style={{ color: colors.textPrimary, fontWeight: "700" }}>Open folder</Text>
                </FocusablePressable>
              </View>
            )))}
          </GlassCard>
        </Animated.View>
      )}

      <View style={S.actionHub}>
        {!Platform.isTV && !isAndroid && (
          <GlassCard>
            <View style={S.sectionHeader}>
              <View style={S.approvalCopy}>
                <Text style={[S.selectionTitle, { color: colors.textPrimary }]}>
                  {discoveryEnabled ? "Nearby sharing is on" : "Receive a file"}
                </Text>
                <Text style={[S.selectionSub, { color: colors.textSecondary }]}>
                  {discoveryEnabled
                    ? discoveryStatus
                    : "Make this device discoverable to nearby senders."}
                </Text>
              </View>
              {!discoveryEnabled && (
                <FocusablePressable
                  onPress={onEnableReceiving}
                  style={S.approvalBtn}
                >
                  <Text style={{ color: colors.accent }}>Enable</Text>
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
                {isAndroid ? "Send" : "Send Files"}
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
                <Camera size={32} color={colors.textPrimary} strokeWidth={2} />
              )}
            </View>
            <Text style={[S.btnLabel, { color: colors.textPrimary }]}>
              {isAndroid ? "Receive" : "Scan code"}
            </Text>
          </FocusablePressable>
        </View>
        {isAndroid &&
          !Platform.isTV &&
          discoveryEnabled &&
          devices.length > 0 && (
            <Text style={[S.selectionSub, { color: colors.textSecondary }]}>
              {discoveryStatus}
            </Text>
          )}

        {hasFiles && (
          <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(MOTION.reveal).reduceMotion(ReduceMotion.System)} exiting={reduceMotion ? undefined : FadeOutUp.duration(MOTION.fade).reduceMotion(ReduceMotion.System)} layout={reduceMotion ? undefined : LinearTransition.duration(MOTION.layout)}>
          <GlassCard style={S.selectionCard} accentBorder>
            <View style={S.selectionHeader}>
              <Text style={[S.selectionTitle, { color: colors.textPrimary }]}>
                {selectedFiles.length} item{selectedFiles.length > 1 ? "s" : ""}{" "}
                ready
              </Text>
              <FocusablePressable
                accessibilityLabel="Clear selected files"
                onPress={onClearFiles}
              >
                <X size={18} color={colors.error} />
              </FocusablePressable>
            </View>
            <Text style={[S.selectionSub, { color: colors.textSecondary }]}>
              {formatSize(totalSelectedBytes)} total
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
                {isSending ? "Sending..." : "Send Now"}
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
                {transferStatus}
              </Text>
            </GlassCard>
          )}

        {transferError && (
          <GlassCard animate padding={SPACING.sm} style={S.transferErrorCard}>
            <Text
              accessibilityLiveRegion="polite"
              style={[S.transferErrorText, { color: colors.textPrimary }]}
            >
              {transferError}
            </Text>
          </GlassCard>
        )}
      </View>

      {pendingApprovals.length > 0 && (
        <View style={S.section}>
          <Text style={[S.sectionTitle, { color: colors.textPrimary }]}>
            Files waiting for you
          </Text>
          {pendingApprovals.map((approval) => {
            const pending = approval.status === "pending";
            return (
              <GlassCard
                key={approval.id}
                style={S.approvalCard}
                accentBorder={pending}
              >
                <View style={S.approvalTop}>
                  <View style={S.approvalCopy}>
                    <Text
                      style={[S.approvalTitle, { color: colors.textPrimary }]}
                    >
                      {approval.fromDevice.name}
                    </Text>
                    <Text
                      style={[S.approvalMeta, { color: colors.textSecondary }]}
                    >
                      {approval.fileNames.join(", ")} -{" "}
                      {formatSize(approval.sizeBytes)}
                    </Text>
                    <Text
                      style={[
                        S.approvalStorage,
                        {
                          color:
                            approval.storageOk === false
                              ? colors.error
                              : colors.success,
                        },
                      ]}
                    >
                      {approval.storageOk === false
                        ? "Not enough free space"
                        : "Enough space available"}
                    </Text>
                  </View>
                  <Text
                    style={[
                      S.approvalStatus,
                      { color: pending ? colors.warning : colors.success },
                    ]}
                  >
                    {approvalStatusLabel[approval.status]}
                  </Text>
                </View>
                {pending && (
                  <View style={S.approvalActions}>
                    <FocusablePressable
                      onPress={() =>
                        onApprovalAction?.(approval.id, "accepted")
                      }
                      style={[
                        S.approvalBtn,
                        { backgroundColor: colors.success },
                      ]}
                    >
                      <Text style={S.approvalBtnText}>Accept</Text>
                    </FocusablePressable>
                    {approval.fromDevice.deviceKey && (
                      <FocusablePressable
                        onPress={() =>
                          onApprovalAction?.(approval.id, "trusted")
                        }
                        style={[
                          S.approvalBtn,
                          { backgroundColor: colors.accent },
                        ]}
                      >
                        <Text style={S.approvalBtnText}>Trust this device</Text>
                      </FocusablePressable>
                    )}
                    <FocusablePressable
                      onPress={() =>
                        onApprovalAction?.(approval.id, "rejected")
                      }
                      style={[S.approvalBtn, { backgroundColor: colors.error }]}
                    >
                      <Text style={S.approvalBtnText}>Reject</Text>
                    </FocusablePressable>
                  </View>
                )}
              </GlassCard>
            );
          })}
        </View>
      )}

      {(!Platform.isTV || hasFiles) && (
        <View style={S.section}>
          <View style={S.sectionHeader}>
            <Text style={[S.sectionTitle, { color: colors.textPrimary }]}>
              Nearby devices
            </Text>
            {!Platform.isTV && onToggleDiscovery ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: SPACING.sm }}>
                <Text style={[S.actionLink, { color: colors.textSecondary }]}>
                  {isRefreshing ? "Updating…" : discoveryEnabled ? "Discovery on" : discoveryError ? "Discovery failed" : "Discovery off"}
                </Text>
                <Switch
                  accessibilityLabel="Nearby device discovery"
                  value={discoveryEnabled}
                  disabled={discoveryToggleLocked || isRefreshing}
                  onValueChange={onToggleDiscovery}
                  trackColor={{ false: colors.borderStrong, true: colors.accent }}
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
                  {isRefreshing ? "Searching…" : discoveryEnabled ? "Search again" : "Find devices"}
                </Text>
              </FocusablePressable>
            )}
          </View>

          {!Platform.isTV && !isRefreshing && (discoveryError || (discoveryEnabled && nearbyAccessMissing)) && (
            <View accessibilityLiveRegion="polite" style={{ gap: 8, paddingVertical: 4 }}>
              <Text style={{ color: discoveryError ? colors.error : colors.textSecondary, fontSize: 13 }}>
                {discoveryError ?? "Nearby access is limited. Allow permissions for full discovery."}
              </Text>
              <FocusablePressable onPress={onStartDiscovery}>
                <Text style={[S.actionLink, { color: colors.accent }]}>{nearbyAccessMissing ? "Allow nearby access / retry" : "Retry discovery"}</Text>
              </FocusablePressable>
            </View>
          )}
          {devices.length === 0 ? (
            <GlassCard style={S.emptyCard}>
              <View style={S.emptyContent}>
                <Text style={[S.emptyText, { color: colors.textSecondary }]}>
                  {isRefreshing
                    ? "Keep CrossBeam open on both devices."
                    : !discoveryEnabled && onToggleDiscovery && !Platform.isTV
                      ? discoveryError ? "Nearby discovery could not start." : "Discovery is off. Turn it on to find nearby devices."
                      : (discoveryStatus ?? "Find a device to start sharing.")}
                </Text>
                {!discoveryEnabled && (!onToggleDiscovery || Platform.isTV) && (
                  <FocusablePressable
                    onPress={onStartDiscovery}
                    style={[S.emptyButton, { backgroundColor: colors.accent }]}
                  >
                    <RefreshCcw size={14} color="#FFFFFF" strokeWidth={4} />
                    <Text style={S.emptyButtonText}>Find devices</Text>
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
                <Animated.View key={device.id} entering={reduceMotion ? undefined : FadeInDown.duration(MOTION.reveal)} exiting={reduceMotion ? undefined : FadeOutUp.duration(MOTION.fade)} layout={reduceMotion ? undefined : LinearTransition.duration(MOTION.layout)}>
                <FocusablePressable
                  disabled={Platform.isTV && !hasFiles}
                  onPress={() => onStartTransfer(device.id)}
                  style={S.deviceCard}
                >
                  <View
                    style={[S.deviceAvatar, { backgroundColor: colors.accent }]}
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
                  <Text style={[S.deviceStatus, { color: colors.textMuted }]}>
                    {isAndroid
                      ? deviceReadinessLabel(device)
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
            Active transfers
          </Text>
          {activeTransfers.map((job) => (
            <GlassCard key={job.id} style={S.jobCard}>
              <View style={S.jobInfo}>
                <TransferActivity job={job} size={23} />
                <Text
                  style={[S.jobName, { color: colors.textPrimary }]}
                  numberOfLines={1}
                >
                  {job.fileNames[0] || "Incoming files"}
                </Text>
                <Text style={[S.jobProgress, { color: colors.accent }]}>
                  {transferPhaseLabel(job)}
                </Text>
              </View>
              <Text style={{ color: colors.textSecondary }}>
                {job.fromDeviceName === "This Device"
                  ? `To ${job.toDeviceName}`
                  : `From ${job.fromDeviceName}`}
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
                  accessibilityLabel={`Cancel ${job.fileNames[0] || "transfer"}`}
                  onPress={() => onCancelTransfer(job.id)}
                  style={S.approvalBtn}
                >
                  <Text style={{ color: colors.error }}>Cancel transfer</Text>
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
            <Text style={[S.linkLabel, { color: colors.textSecondary }]}>
              History
            </Text>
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
            <Text style={[S.linkLabel, { color: colors.textSecondary }]}>
              Settings
            </Text>
          </FocusablePressable>
        </View>
      )}
    </ScrollView>
  );
}

const S = StyleSheet.create({
  container: { flex: 1, paddingTop: SPACING.md },

  tvStatusCard: { marginBottom: SPACING.xl, paddingVertical: SPACING.lg },
  tvStatusTitle: { fontSize: 20, fontWeight: "900" },
  tvStatusSub: { fontSize: 14, fontWeight: "600", marginTop: 4 },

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
  mainButtons: { flexDirection: "row", gap: SPACING.md },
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

  approvalCard: { gap: SPACING.md },
  approvalTop: { flexDirection: "row", gap: SPACING.md },
  approvalCopy: { flex: 1 },
  approvalTitle: { fontSize: 15, fontWeight: "900" },
  approvalMeta: { fontSize: 12, lineHeight: 18, marginTop: 3 },
  approvalStorage: { fontSize: 11, fontWeight: "800", marginTop: 5 },
  approvalStatus: {
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  approvalActions: { flexDirection: "row", gap: SPACING.xs, flexWrap: "wrap" },
  approvalBtn: {
    minHeight: 38,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    alignItems: "center",
    justifyContent: "center",
  },
  approvalBtnText: { color: "#FFF", fontSize: 12, fontWeight: "900" },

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
    marginRight: SPACING.md,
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
