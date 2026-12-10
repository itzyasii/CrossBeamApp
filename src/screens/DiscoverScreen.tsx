import { useLanguage } from "@/i18n/useLanguage";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Reanimated, {
  FadeInDown,
  FadeOut,
  LinearTransition,
  ReduceMotion,
} from "react-native-reanimated";
import {
  Bookmark,
  RefreshCcw,
  Send,
  ShieldCheck,
  Smartphone,
  Tablet,
  Tv,
  Wifi,
} from "lucide-react-native";

import { GlassCard } from "@/components/GlassCard";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { CrossBeamActivity } from "@/components/CrossBeamActivity";
import { useTheme } from "@/hooks/useTheme";
import { gradients, FONT_SIZE, RADIUS, SPACING } from "@/theme/colors";
import { Device } from "@/types/domain";
import { FocusablePressable } from "@/components/FocusablePressable";
import { canSendTo, deviceReadinessLabel } from "@/utils/deviceReadiness";
import { easeOut, MOTION, useMotion } from "@/theme/motion";

export type NearbyDevicesProps = {
  devices: Device[];
  onRefresh: () => void;
  isRefreshing: boolean;
  discoveryEnabled?: boolean;
  statusMessage: string;
  onSelectDevice?: (deviceId: string) => void;
  onSaveDevice?: (device: Device) => void;
  onScanQr?: () => void;
  compact?: boolean;
  nearbyAccessMissing?: boolean;
  discoveryError?: string | null;
};

const DEVICE_ENTER = FadeInDown.duration(MOTION.reveal)
  .withInitialValues({
    opacity: 0,
    transform: [{ translateY: 8 }, { scale: 0.98 }],
  })
  .reduceMotion(ReduceMotion.System);
const DEVICE_EXIT = FadeOut.duration(MOTION.fade).reduceMotion(
  ReduceMotion.System,
);
const DISCOVERY_LAYOUT = LinearTransition.duration(MOTION.layout).reduceMotion(
  ReduceMotion.System,
);

const platformLabel: Record<Device["platform"], string> = {
  android: "Android Phone",
  ios: "iPhone / iPad",
  "android-tv": "Android TV",
};

const PlatformIcon = ({
  platform,
  trusted,
  photo,
  name,
}: {
  platform: Device["platform"];
  trusted?: boolean;
  photo?: string;
  name: string;
}) => {
  const { colors } = useTheme();
  if (photo) {
    return <ProfileAvatar photoBase64={photo} name={name} size={48} />;
  }
  const Icon =
    platform === "android-tv" ? Tv : platform === "ios" ? Tablet : Smartphone;
  return (
    <View
      style={[
        S.deviceIconBox,
        {
          backgroundColor: trusted
            ? colors.accentHighlight
            : colors.surfaceHover,
          borderColor: trusted ? colors.borderAccent : colors.border,
        },
      ]}
    >
      <Icon
        size={26}
        color={trusted ? colors.accentLight : colors.textSecondary}
        strokeWidth={2.2}
      />
    </View>
  );
};

const PulseDot = ({ active }: { active: boolean }) => {
  const { colors } = useTheme();
  const { reduceMotion } = useMotion();
  const s = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!active || reduceMotion) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(s, {
          toValue: 1.8,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(s, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, reduceMotion, s]);

  return (
    <View style={S.pulseWrap}>
      {active && !reduceMotion && (
        <Animated.View
          style={[
            S.pulseHalo,
            {
              backgroundColor: colors.success,
              opacity: s.interpolate({
                inputRange: [1, 1.8],
                outputRange: [0.4, 0],
              }),
              transform: [{ scale: s }],
            },
          ]}
        />
      )}
      <View
        style={[
          S.pulseCore,
          { backgroundColor: active ? colors.success : colors.textMuted },
        ]}
      />
    </View>
  );
};

const DiscoveryMark = ({ searching }: { searching: boolean }) => {
  return (
    <View style={S.radar}>
      {[76, 126, 176, 226].map((r) => (
        <View
          key={r}
          style={[S.radarRing, { width: r, height: r, borderRadius: r / 2 }]}
        />
      ))}
      {searching ? (
        <CrossBeamActivity size={94} />
      ) : (
        <View style={S.radarCore} />
      )}
    </View>
  );
};

const DeviceRow = ({
  device,
  index,
  onSelectDevice,
  onSaveDevice,
  compact,
}: {
  device: Device;
  index: number;
  onSelectDevice?: (id: string) => void;
  onSaveDevice?: (device: Device) => void;
  compact?: boolean;
}) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const { reduceMotion } = useMotion();
  const animate = !compact && !reduceMotion;
  const fade = useRef(new Animated.Value(animate ? 0 : 1)).current;

  useEffect(() => {
    if (!animate) {
      fade.setValue(1);
      return;
    }
    const entrance = Animated.timing(fade, {
      toValue: 1,
      duration: MOTION.reveal,
      delay: Math.min(index, 3) * 20,
      easing: easeOut,
      useNativeDriver: true,
    });
    entrance.start();
    return () => entrance.stop();
  }, [animate, fade, index]);

  const canConnect = compact
    ? canSendTo(device)
    : device.isTransferReady || device.connection === "wifi-direct";
  const canSave =
    !device.isTrusted &&
    Boolean(device.deviceKey) &&
    device.id === `peer-${device.deviceKey}`;
  const stateLabel = device.isTransferReady
    ? "Ready"
    : device.availability === "connecting"
      ? "Connecting"
      : device.connection === "wifi-direct"
        ? "Connect"
        : "Not ready";
  return (
    <Animated.View style={animate ? { opacity: fade } : undefined}>
      <GlassCard
        padding={compact ? SPACING.sm : SPACING.md}
        style={compact ? { borderRadius: RADIUS.md } : undefined}
      >
        <View style={S.deviceRow}>
          <PlatformIcon
            platform={device.platform}
            trusted={device.isTrusted}
            photo={device.profilePhoto}
            name={device.name}
          />
          <View style={S.deviceInfo}>
            <View style={S.nameLine}>
              <Text
                style={[S.deviceName, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {device.name}
              </Text>
              {device.isTrusted && (
                <View
                  style={[
                    S.trusted,
                    {
                      backgroundColor: colors.successMuted,
                      borderColor: `${colors.success}55`,
                    },
                  ]}
                >
                  <ShieldCheck
                    size={12}
                    color={colors.success}
                    strokeWidth={2.5}
                  />
                  <Text style={[S.trustedText, { color: colors.success }]}>
                    {t("Saved")}
                  </Text>
                </View>
              )}
            </View>
            <Text
              style={[S.deviceMeta, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {t(platformLabel[device.platform])}
            </Text>
            <Text
              style={[S.routeStatus, { color: colors.textMuted }]}
              numberOfLines={2}
            >
              {t(
                compact
                  ? deviceReadinessLabel(device)
                  : (device.statusMessage ?? stateLabel),
              )}
            </Text>
          </View>
          {!compact && <PulseDot active={Boolean(device.isTransferReady)} />}
          {onSaveDevice && canSave && (
            <FocusablePressable
              onPress={() => onSaveDevice(device)}
              accessibilityLabel={t("Save {device}", { device: device.name })}
              style={[
                S.saveButton,
                {
                  backgroundColor: compact
                    ? "transparent"
                    : colors.surfaceHover,
                  borderColor: compact ? "transparent" : colors.border,
                },
              ]}
            >
              {compact ? (
                <Bookmark size={20} color={colors.accentLight} />
              ) : (
                <Text style={[S.sendText, { color: colors.textPrimary }]}>
                  {t("Save")}
                </Text>
              )}
            </FocusablePressable>
          )}
          {onSelectDevice && (
            <FocusablePressable
              onPress={() => onSelectDevice?.(device.id)}
              disabled={!canConnect || device.availability === "connecting"}
              style={[
                S.sendButton,
                {
                  backgroundColor: device.isTransferReady
                    ? colors.accent
                    : colors.surfaceHover,
                  borderColor: colors.border,
                  opacity: canConnect ? 1 : 0.55,
                },
              ]}
              accessibilityRole="button"
            >
              <Send
                size={14}
                color={device.isTransferReady ? "#FFFFFF" : colors.textPrimary}
                strokeWidth={2.5}
              />
              <Text
                style={[
                  S.sendText,
                  {
                    color: device.isTransferReady
                      ? "#FFFFFF"
                      : colors.textPrimary,
                  },
                ]}
              >
                {t(compact && device.isTransferReady ? "Send" : stateLabel)}
              </Text>
            </FocusablePressable>
          )}
        </View>
      </GlassCard>
    </Animated.View>
  );
};

function DiscoverScreenImpl(props: NearbyDevicesProps) {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={S.scroll}
    >
      <NearbyDevicesSection {...props} />
    </ScrollView>
  );
}

export function NearbyDevicesSection({
  devices,
  onRefresh,
  isRefreshing,
  discoveryEnabled = false,
  statusMessage,
  onSelectDevice,
  onSaveDevice,
  onScanQr,
  compact = false,
  nearbyAccessMissing = false,
  discoveryError = null,
}: NearbyDevicesProps) {
  const { colors } = useTheme();
  const { t, count } = useLanguage();
  const { reduceMotion } = useMotion();
  const phase = isRefreshing
    ? "searching"
    : nearbyAccessMissing
      ? "permission"
      : !discoveryEnabled
        ? "idle"
        : discoveryError
          ? "error"
          : devices.length
            ? "found"
            : "empty";
  const nearbyHint =
    phase === "searching"
      ? "Looking for nearby devices. Keep CrossBeam open on both."
      : phase === "permission" && onScanQr
        ? "You can still scan a QR code on the same network."
        : discoveryEnabled
          ? statusMessage
          : "Open CrossBeam on the other device.";
  const animateCompact = compact && !reduceMotion;

  return (
    <>
      {compact ? (
        <Reanimated.View
          layout={animateCompact ? DISCOVERY_LAYOUT : undefined}
          style={S.nearbySection}
        >
          <View style={S.compactHeading}>
            <View style={[S.beam, { backgroundColor: colors.accentLight }]} />
            <Text
              accessibilityRole="header"
              style={[S.sectionTitle, { color: colors.textPrimary }]}
            >
              {t("Nearby")}
            </Text>
            <Text style={[S.compactCount, { color: colors.textMuted }]}>
              {count("{count} found", devices.length)}
            </Text>
          </View>
          <View
            style={[
              S.compactBar,
              {
                borderColor: colors.borderAccent,
                backgroundColor: colors.surface,
              },
            ]}
          >
            <LinearGradient
              pointerEvents="none"
              colors={[colors.accentHighlight, "transparent"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={S.compactBarRow}>
              <CrossBeamActivity size={34} active={isRefreshing} />
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <Text style={[S.compactKicker, { color: colors.accentLight }]}>
                  {t("Nearby discovery")}
                </Text>
                <Text
                  accessibilityLiveRegion="polite"
                  style={[
                    S.discoveryHint,
                    {
                      color: discoveryError ? colors.error : colors.textPrimary,
                    },
                  ]}
                >
                  {t(
                    discoveryError && !isRefreshing
                      ? discoveryError
                      : nearbyHint,
                  )}
                </Text>
              </View>
              <FocusablePressable
                disabled={isRefreshing}
                accessibilityState={{ busy: isRefreshing }}
                onPress={() => {
                  if (!isRefreshing) onRefresh();
                }}
                style={[
                  S.compactSearch,
                  {
                    backgroundColor: colors.accent,
                    opacity: isRefreshing ? 0.7 : 1,
                  },
                ]}
              >
                {!isRefreshing && <RefreshCcw size={15} color="#FFFFFF" />}
                <Text style={[S.sendText, { color: "#FFFFFF" }]}>
                  {isRefreshing
                    ? t("Searching…")
                    : phase === "permission"
                      ? t("Allow access")
                      : phase === "idle"
                        ? t("Find devices")
                        : t("Search again")}
                </Text>
              </FocusablePressable>
            </View>
            {nearbyAccessMissing && (
              <FocusablePressable
                onPress={() => void Linking.openSettings().catch(() => {})}
                style={S.settingsAction}
              >
                <Text style={[S.discoveryHint, { color: colors.accentLight }]}>
                  {t("Open device settings")}
                </Text>
              </FocusablePressable>
            )}
            {onScanQr && (
              <FocusablePressable onPress={onScanQr} style={S.settingsAction}>
                <Text style={[S.discoveryHint, { color: colors.accentLight }]}>
                  {t("Scan QR code")}
                </Text>
              </FocusablePressable>
            )}
          </View>
        </Reanimated.View>
      ) : (
        <GlassCard animate>
          <View style={S.scanBody}>
            <DiscoveryMark searching={isRefreshing} />
            <Text style={[S.scanTitle, { color: colors.textPrimary }]}>
              {isRefreshing
                ? t("Looking nearby…")
                : discoveryEnabled
                  ? t("Nearby devices")
                  : t("Find a device")}
            </Text>
            <Text style={[S.scanSub, { color: colors.textSecondary }]}>
              {t(statusMessage)}
            </Text>
            <FocusablePressable
              onPress={() => {
                if (!isRefreshing) onRefresh();
              }}
              accessibilityState={{ busy: isRefreshing }}
            >
              <LinearGradient
                colors={gradients.primary}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={S.scanBtn}
              >
                {isRefreshing ? (
                  <CrossBeamActivity size={28} />
                ) : (
                  <RefreshCcw size={16} color="#FFFFFF" strokeWidth={2.5} />
                )}
                <Text style={S.scanBtnText}>
                  {nearbyAccessMissing
                    ? t("Allow nearby access")
                    : isRefreshing
                      ? t("Searching for devices…")
                      : discoveryEnabled
                        ? t("Look again")
                        : t("Find devices")}
                </Text>
              </LinearGradient>
            </FocusablePressable>
            {nearbyAccessMissing && (
              <FocusablePressable
                onPress={() => {
                  void Linking.openSettings().catch(() => {});
                }}
              >
                <Text style={{ color: colors.accent }}>
                  {t("Open Android settings")}
                </Text>
              </FocusablePressable>
            )}
          </View>
        </GlassCard>
      )}

      {devices.length === 0 ? (
        !compact && (
          <GlassCard>
            <View style={S.empty}>
              <Wifi size={42} color={colors.accentLight} strokeWidth={2.1} />
              <Text style={[S.emptyTitle, { color: colors.textPrimary }]}>
                {isRefreshing
                  ? t("Searching for devices…")
                  : discoveryEnabled
                    ? t("No devices found")
                    : t("Ready when you are")}
              </Text>
              <Text style={[S.emptySub, { color: colors.textSecondary }]}>
                {discoveryEnabled
                  ? t(
                      "Keep both devices nearby, unlocked, and open in CrossBeam.",
                    )
                  : t("Find phones, tablets, and TVs near you.")}
              </Text>
              {!discoveryEnabled && (
                <FocusablePressable
                  onPress={onRefresh}
                  accessibilityRole="button"
                >
                  <LinearGradient
                    colors={gradients.primary}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={S.emptyBtn}
                  >
                    <RefreshCcw size={14} color="#FFFFFF" strokeWidth={2.5} />
                    <Text style={S.emptyBtnText}>{t("Find devices")}</Text>
                  </LinearGradient>
                </FocusablePressable>
              )}
            </View>
          </GlassCard>
        )
      ) : (
        <View style={S.list}>
          {!compact && (
            <Text style={[S.listHeader, { color: colors.textMuted }]}>
              {count("{count} found", devices.length)}
            </Text>
          )}
          {devices.map((device, index) =>
            compact ? (
              <Reanimated.View
                key={device.id}
                entering={animateCompact ? DEVICE_ENTER : undefined}
                exiting={animateCompact ? DEVICE_EXIT : undefined}
                layout={animateCompact ? DISCOVERY_LAYOUT : undefined}
              >
                <DeviceRow
                  device={device}
                  index={index}
                  onSelectDevice={onSelectDevice}
                  onSaveDevice={onSaveDevice}
                  compact
                />
              </Reanimated.View>
            ) : (
              <DeviceRow
                key={device.id}
                device={device}
                index={index}
                onSelectDevice={onSelectDevice}
                onSaveDevice={onSaveDevice}
              />
            ),
          )}
        </View>
      )}
    </>
  );
}

export const DiscoverScreen = React.memo(DiscoverScreenImpl);

const S = StyleSheet.create({
  compactHeading: { flexDirection: "row", alignItems: "center", gap: 8 },
  beam: { width: 3, height: 16, borderRadius: 2 },
  compactCount: { marginStart: "auto", fontSize: FONT_SIZE.xs },
  compactBar: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
    overflow: "hidden",
    gap: 4,
  },
  compactBarRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  compactKicker: { fontSize: 10, fontWeight: "800", letterSpacing: 0.8 },
  compactSearch: {
    minHeight: 44,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  scroll: { gap: SPACING.md, paddingBottom: SPACING.md },
  nearbySection: { gap: SPACING.sm },
  sectionTitle: { fontSize: FONT_SIZE.lg, fontWeight: "800" },
  discoveryActions: { gap: SPACING.sm, maxWidth: 420 },
  discoveryHint: { fontSize: FONT_SIZE.sm, lineHeight: 20 },
  discoveryAction: {
    minHeight: 46,
    borderWidth: 2,
    borderColor: "transparent",
    borderRadius: RADIUS.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  discoveryActionText: {
    fontSize: FONT_SIZE.base,
    fontWeight: "800",
    flexShrink: 1,
  },
  discoveryActionIcon: {
    width: 30,
    height: 30,
    justifyContent: "center",
    alignItems: "center",
  },
  settingsAction: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.sm,
  },
  scanBody: {
    alignItems: "center",
    gap: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  statusPill: {
    minHeight: 30,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: {
    fontSize: FONT_SIZE.xs,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  scanTitle: { fontSize: FONT_SIZE.lg, fontWeight: "800", textAlign: "center" },
  scanSub: {
    fontSize: FONT_SIZE.sm,
    textAlign: "center",
    lineHeight: 20,
    maxWidth: 300,
  },
  scanBtn: {
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.xxl,
    paddingVertical: SPACING.md,
    marginTop: SPACING.xs,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  scanBtnText: { color: "#fff", fontWeight: "800", fontSize: FONT_SIZE.base },
  radar: {
    width: 226,
    height: 226,
    alignItems: "center",
    justifyContent: "center",
  },
  radarRing: {
    position: "absolute",
    borderWidth: 1,
    borderColor: "rgba(192,193,255,0.16)",
  },
  radarCore: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#C0C1FF",
    shadowColor: "#C0C1FF",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 16,
  },
  pulseWrap: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  pulseHalo: { position: "absolute", width: 14, height: 14, borderRadius: 7 },
  pulseCore: { width: 8, height: 8, borderRadius: 4 },
  list: { gap: SPACING.sm },
  listHeader: {
    fontSize: FONT_SIZE.xs,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: SPACING.xs,
  },
  deviceRow: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  deviceIconBox: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  deviceInfo: { flex: 1, minWidth: 0 },
  nameLine: { flexDirection: "row", alignItems: "center", gap: SPACING.xs },
  deviceName: { fontSize: FONT_SIZE.base, fontWeight: "800", flexShrink: 1 },
  deviceMeta: { fontSize: FONT_SIZE.xs, marginTop: 3, fontWeight: "700" },
  routeStatus: {
    fontSize: 10,
    lineHeight: 14,
    marginTop: 3,
    fontWeight: "600",
  },
  capabilityRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    marginTop: 6,
  },
  capabilityChip: {
    overflow: "hidden",
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
    fontSize: 9,
    fontWeight: "900",
  },
  trusted: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  trustedText: { fontSize: 9, fontWeight: "900" },
  sendButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    paddingHorizontal: SPACING.sm,
  },
  sendText: { fontSize: FONT_SIZE.xs, fontWeight: "900" },
  saveButton: {
    minHeight: 44,
    justifyContent: "center",
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    paddingHorizontal: SPACING.sm,
  },
  empty: { alignItems: "center", gap: SPACING.sm, paddingVertical: SPACING.md },
  emptyTitle: { fontSize: FONT_SIZE.md, fontWeight: "800" },
  emptySub: {
    fontSize: FONT_SIZE.sm,
    textAlign: "center",
    lineHeight: 20,
    maxWidth: 260,
  },
  emptyBtn: {
    minHeight: 40,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.xs,
    marginTop: SPACING.xs,
  },
  emptyBtnText: { color: "#FFFFFF", fontSize: FONT_SIZE.xs, fontWeight: "900" },
  statsGrid: { flexDirection: "row", gap: SPACING.md },
  statCard: { flex: 1 },
  statLabel: { fontSize: FONT_SIZE.xs, fontWeight: "900", letterSpacing: 1 },
  statValue: {
    fontSize: FONT_SIZE.lg,
    fontWeight: "900",
    marginTop: SPACING.sm,
  },
  statSub: { fontSize: FONT_SIZE.xs, fontWeight: "700", marginTop: 2 },
});
