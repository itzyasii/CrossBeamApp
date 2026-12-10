import { useLanguage } from "@/i18n/useLanguage";
import { Message } from "@/i18n/Message";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  BookmarkCheck,
  Monitor,
  PlusCircle,
  Send,
  ShieldCheck,
  Smartphone,
  Tv,
} from "lucide-react-native";

import { GlassCard } from "@/components/GlassCard";
import {
  BrandedRefreshGesture,
  useBrandedRefresh,
} from "@/components/BrandedRefresh";
import { CrossBeamActivity } from "@/components/CrossBeamActivity";
import { useTheme } from "@/hooks/useTheme";
import {
  getTrustedDevices,
  removeTrustedDevice,
  saveDevice,
} from "@/store/database";
import { Device } from "@/types/domain";
import { FONT_SIZE, RADIUS, SPACING } from "@/theme/colors";
import { FocusablePressable } from "@/components/FocusablePressable";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { NearbyDevicesProps, NearbyDevicesSection } from "./DiscoverScreen";
import { canSendTo, deviceReadinessLabel } from "@/utils/deviceReadiness";

const DeviceIcon = ({ platform }: { platform: Device["platform"] }) => {
  const Icon =
    platform === "android-tv" ? Tv : platform === "ios" ? Monitor : Smartphone;
  const { colors } = useTheme();
  return (
    <View style={[S.deviceIcon, { backgroundColor: colors.accentHighlight }]}>
      <Icon size={26} color={colors.accentLight} strokeWidth={2.2} />
    </View>
  );
};

const DeviceAction = ({
  label,
  icon: Icon,
  onPress,
  tone = "secondary",
  accessibilityLabel,
}: {
  label: string;
  icon: typeof Send;
  onPress: () => void;
  tone?: "primary" | "secondary" | "danger";
  accessibilityLabel?: string;
}) => {
  const { colors } = useTheme();
  const color = tone === "danger" ? colors.error : colors.accentLight;
  return (
    <FocusablePressable
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={[
        S.action,
        tone === "primary" && { backgroundColor: colors.accentHighlight },
      ]}
    >
      <Icon size={15} color={color} strokeWidth={2.2} />
      <Message style={[S.actionText, { color }]} message={label} />
    </FocusablePressable>
  );
};

const platformLabel: Record<Device["platform"], string> = {
  android: "Android",
  ios: "iOS",
  "android-tv": "Android TV",
};

type Props = {
  onPairDevice?: () => void;
  nearby?: NearbyDevicesProps;
  scrollToTopRequest?: number;
};

function DevicesScreenImpl({
  onPairDevice,
  nearby,
  scrollToTopRequest = 0,
}: Props) {
  const { colors, isDark } = useTheme();
  const { t, count } = useLanguage();
  const [devices, setDevices] = useState<Device[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const scrollView = useRef<ScrollView>(null);

  useEffect(() => {
    if (scrollToTopRequest)
      scrollView.current?.scrollTo({ y: 0, animated: false });
  }, [scrollToTopRequest]);

  const loadData = useCallback(async () => {
    setRefreshing(true);
    try {
      setDevices(await getTrustedDevices());
    } finally {
      setRefreshing(false);
    }
  }, []);
  const handleRefresh = async () => {
    await Promise.all([loadData(), nearby?.onRefresh()]);
  };
  const brandedRefresh = useBrandedRefresh(handleRefresh);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const saveNearbyDevice = async (device: Device) => {
    if (await saveDevice({ ...device, isTrusted: true })) {
      await loadData();
    } else {
      Alert.alert(t("Couldn’t save device"), t("Try saving the device again."));
    }
  };

  const confirmRemove = (device: Device) => {
    Alert.alert(
      t("Remove saved device?"),
      t(
        "Remove {device} from your saved devices and revoke any automatic receiving permission.",
        { device: device.name },
      ),
      [
        { text: t("Cancel"), style: "cancel" },
        {
          text: t("Remove"),
          style: "destructive",
          onPress: async () => {
            if (await removeTrustedDevice(device.id)) {
              await loadData();
            } else {
              Alert.alert(
                t("Couldn’t remove device"),
                t("Try removing the device again."),
              );
            }
          },
        },
      ],
    );
  };

  if (Platform.isTV) {
    const peers = (nearby?.devices ?? []).filter(
      (peer) =>
        !devices.some(
          (saved) =>
            saved.id === peer.id ||
            Boolean(saved.deviceKey && saved.deviceKey === peer.deviceKey),
        ),
    );
    const focus = {
      borderColor: colors.accentLight,
      borderWidth: 3,
      backgroundColor: colors.accentHighlight,
    };
    const action = (
      label: string,
      onPress: () => void,
      preferred = false,
      busy = false,
    ) => (
      <FocusablePressable
        onPress={onPress}
        hasTVPreferredFocus={preferred}
        accessibilityState={{ busy }}
        style={[
          TV.action,
          {
            backgroundColor: colors.surfaceHover,
            borderColor: colors.borderStrong,
          },
        ]}
        focusedStyle={{
          ...focus,
          ...(isDark && label.includes("Search nearby")
            ? { shadowOpacity: 0, elevation: 0 }
            : {}),
        }}
      >
        {busy && <CrossBeamActivity size={28} />}
        <Message
          style={[TV.actionText, { color: colors.textPrimary }]}
          message={label}
        />
      </FocusablePressable>
    );
    const renderDevice = (device: Device, saved: boolean) => {
      const live = saved
        ? nearby?.devices.find(
            (peer) =>
              peer.id === device.id ||
              Boolean(device.deviceKey && peer.deviceKey === device.deviceKey),
          )
        : device;
      const name = live?.name ?? device.name;
      const photo = live?.profilePhoto ?? device.profilePhoto;
      const canSave =
        !saved &&
        Boolean(device.deviceKey) &&
        device.id === `peer-${device.deviceKey}`;
      return (
        <View
          key={device.id}
          style={[
            TV.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={TV.deviceRow}>
            {photo ? (
              <ProfileAvatar photoBase64={photo} name={name} size={42} />
            ) : (
              <DeviceIcon platform={device.platform} />
            )}
            <View style={TV.copy}>
              <Text
                numberOfLines={1}
                style={[TV.name, { color: colors.textPrimary }]}
              >
                {name}
              </Text>
              <Text
                numberOfLines={2}
                style={[TV.meta, { color: colors.textSecondary }]}
              >
                {t(platformLabel[device.platform])} ·{" "}
                {live ? t(deviceReadinessLabel(live)) : t("Not seen nearby")}
                {saved && device.trustedFingerprint
                  ? ` · ${t("Auto-accept")}`
                  : ""}
              </Text>
            </View>
          </View>
          <View style={TV.actions}>
            {live &&
              nearby?.onSelectDevice &&
              canSendTo(live) &&
              action("Send", () => nearby.onSelectDevice?.(live.id))}
            {canSave &&
              action("Save", () => {
                void saveNearbyDevice(device);
              })}
            {saved && action("Remove", () => confirmRemove(device))}
          </View>
        </View>
      );
    };
    return (
      <View style={TV.screen}>
        <View style={TV.header}>
          <View style={TV.copy}>
            <Message
              style={[TV.title, { color: colors.textPrimary }]}
              message="Devices"
            />
            <Message
              style={[TV.meta, { color: colors.textSecondary }]}
              message="Find and manage devices on your network."
            />
          </View>
          {nearby &&
            action(
              nearby.isRefreshing ? "Searching for devices…" : "Search nearby",
              () => {
                if (!nearby.isRefreshing) handleRefresh();
              },
              true,
              nearby.isRefreshing,
            )}
        </View>
        <View style={TV.columns}>
          <View style={TV.column}>
            <View style={TV.sectionHeader}>
              <Message
                style={[TV.heading, { color: colors.textPrimary }]}
                message="Nearby"
              />
              <Text style={[TV.meta, { color: colors.textMuted }]}>
                {count("{count} found", peers.length)}
              </Text>
            </View>
            <ScrollView
              style={TV.list}
              contentContainerStyle={TV.listContent}
              showsVerticalScrollIndicator
            >
              {peers.length ? (
                peers.map((device) => renderDevice(device, false))
              ) : (
                <View
                  style={[
                    TV.empty,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  {nearby?.isRefreshing ? (
                    <CrossBeamActivity size={46} />
                  ) : (
                    <Smartphone size={30} color={colors.accentLight} />
                  )}
                  <Text style={[TV.name, { color: colors.textPrimary }]}>
                    {nearby?.isRefreshing
                      ? t("Looking for devices…")
                      : t("No new devices nearby")}
                  </Text>
                  <Text style={[TV.emptyText, { color: colors.textSecondary }]}>
                    {nearby?.discoveryError ??
                      t("Open CrossBeam on your phone to find it here.")}
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
          <View style={TV.column}>
            <View style={TV.sectionHeader}>
              <Message
                style={[TV.heading, { color: colors.textPrimary }]}
                message="Saved"
              />
              <Text style={[TV.meta, { color: colors.textMuted }]}>
                {count("{count} saved", devices.length)}
              </Text>
            </View>
            <ScrollView
              ref={scrollView}
              style={TV.list}
              contentContainerStyle={TV.listContent}
              showsVerticalScrollIndicator
            >
              {devices.length ? (
                devices.map((device) => renderDevice(device, true))
              ) : (
                <View
                  style={[
                    TV.empty,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <ShieldCheck size={30} color={colors.accentLight} />
                  <Text style={[TV.name, { color: colors.textPrimary }]}>
                    {refreshing
                      ? t("Loading devices…")
                      : t("Nothing saved yet")}
                  </Text>
                  <Text style={[TV.emptyText, { color: colors.textSecondary }]}>
                    {t("Save a nearby device for quick access next time.")}
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <BrandedRefreshGesture gesture={brandedRefresh.gesture}>
        <ScrollView
          ref={scrollView}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={S.container}
          {...brandedRefresh.scrollProps}
        >
          <View style={S.header}>
            <View style={S.headerCopy}>
              <Message
                style={[S.title, { color: colors.textPrimary }]}
                message="Devices"
              />
              <Text style={[S.subtitle, { color: colors.textSecondary }]}>
                {nearby
                  ? t("Nearby devices & saved connections.")
                  : t("Manage devices you've chosen to remember.")}
              </Text>
            </View>
            {!nearby && !Platform.isTV && (
              <FocusablePressable
                onPress={onPairDevice}
                style={[S.pairButton, { backgroundColor: colors.accent }]}
              >
                <PlusCircle size={18} color="#FFFFFF" strokeWidth={2.4} />
                <Text style={S.pairText}>{t("Add")}</Text>
              </FocusablePressable>
            )}
          </View>

          {nearby && (
            <View style={S.nearbySection}>
              <NearbyDevicesSection
                {...nearby}
                devices={nearby.devices.filter(
                  (peer) =>
                    !devices.some(
                      (saved) =>
                        saved.id === peer.id ||
                        Boolean(
                          saved.deviceKey && saved.deviceKey === peer.deviceKey,
                        ),
                    ),
                )}
                onSaveDevice={saveNearbyDevice}
                compact
                onScanQr={undefined}
              />
            </View>
          )}
          <View style={S.sectionHeader}>
            <View style={S.sectionCopy}>
              <View
                style={[S.sectionBeam, { backgroundColor: colors.accentLight }]}
              />
              <Message
                accessibilityRole="header"
                style={[S.sectionTitle, { color: colors.textPrimary }]}
                message="Saved"
              />
            </View>
            <Text style={[S.deviceCount, { color: colors.textMuted }]}>
              {count("{count} saved", devices.length)}
            </Text>
          </View>

          {devices.length === 0 ? (
            <View style={S.emptyState}>
              <View
                style={[
                  S.emptyIcon,
                  { backgroundColor: colors.accentHighlight },
                ]}
              >
                <ShieldCheck
                  size={26}
                  color={colors.accentLight}
                  strokeWidth={2.2}
                />
              </View>
              <View style={S.emptyCopy}>
                <Text style={[S.emptyTitle, { color: colors.textPrimary }]}>
                  {refreshing
                    ? t("Loading saved devices…")
                    : t("Nothing saved yet")}
                </Text>
                <Text style={[S.emptyText, { color: colors.textSecondary }]}>
                  {nearby
                    ? t("Tap the bookmark to save a nearby device.")
                    : t("Add a device to make it easy to find next time.")}
                </Text>
              </View>
            </View>
          ) : (
            <View style={S.savedList}>
              {devices.map((device) => {
                const liveDevice = nearby?.devices.find(
                  (peer) =>
                    peer.id === device.id ||
                    Boolean(
                      device.deviceKey && peer.deviceKey === device.deviceKey,
                    ),
                );
                const name = liveDevice?.name ?? device.name;
                const readiness = liveDevice
                  ? t(deviceReadinessLabel(liveDevice))
                  : nearby?.discoveryEnabled
                    ? t("Not seen nearby")
                    : t("Search nearby to connect");
                const profilePhoto =
                  liveDevice?.profilePhoto ?? device.profilePhoto;
                return (
                  <GlassCard
                    key={device.id}
                    padding={SPACING.sm}
                    style={{ borderRadius: RADIUS.md }}
                  >
                    <View style={S.savedDeviceRow}>
                      {profilePhoto ? (
                        <ProfileAvatar
                          photoBase64={profilePhoto}
                          name={name}
                          size={48}
                        />
                      ) : (
                        <DeviceIcon platform={device.platform} />
                      )}
                      <View style={S.deviceCopy}>
                        <View style={S.deviceTitleRow}>
                          <Text
                            style={[
                              S.deviceName,
                              { color: colors.textPrimary },
                            ]}
                            numberOfLines={1}
                          >
                            {name}
                          </Text>
                        </View>
                        <Text
                          style={[
                            S.deviceMeta,
                            { color: colors.textSecondary },
                          ]}
                          numberOfLines={1}
                        >
                          {t(platformLabel[device.platform])}
                        </Text>
                        <Text
                          style={[S.deviceStatus, { color: colors.textMuted }]}
                          numberOfLines={1}
                        >
                          {readiness}
                          {device.trustedFingerprint
                            ? ` · ${t("Auto-accept")}`
                            : ""}
                        </Text>
                      </View>
                      <FocusablePressable
                        accessibilityLabel={t("Remove saved device {device}", {
                          device: name,
                        })}
                        onPress={() => confirmRemove(device)}
                        style={S.bookmarkAction}
                      >
                        <BookmarkCheck size={21} color={colors.accentLight} />
                      </FocusablePressable>
                      <View style={S.actions}>
                        {nearby?.onSelectDevice &&
                          liveDevice &&
                          canSendTo(liveDevice) && (
                            <DeviceAction
                              label="Send"
                              icon={Send}
                              tone="primary"
                              onPress={() =>
                                nearby.onSelectDevice?.(liveDevice.id)
                              }
                              accessibilityLabel={t("Send to {device}", {
                                device: name,
                              })}
                            />
                          )}
                      </View>
                    </View>
                  </GlassCard>
                );
              })}
            </View>
          )}
        </ScrollView>
      </BrandedRefreshGesture>
      {brandedRefresh.indicator}
    </View>
  );
}

export const DevicesScreen = React.memo(DevicesScreenImpl);

const S = StyleSheet.create({
  container: { gap: SPACING.xl, paddingBottom: SPACING.lg },
  sectionBeam: { width: 3, height: 16, borderRadius: 2 },
  bookmarkAction: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: RADIUS.sm,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: SPACING.md,
  },
  headerCopy: { flex: 1, gap: SPACING.xs },
  title: {
    fontSize: FONT_SIZE.xl,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  subtitle: { fontSize: FONT_SIZE.sm, lineHeight: 20 },
  pairButton: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
  },
  pairText: { color: "#FFFFFF", fontSize: FONT_SIZE.sm, fontWeight: "800" },
  nearbySection: { gap: SPACING.sm },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  sectionCopy: { flex: 1, gap: 8, flexDirection: "row", alignItems: "center" },
  sectionTitle: { fontSize: FONT_SIZE.lg, fontWeight: "800" },
  sectionSubtitle: { fontSize: FONT_SIZE.xs, lineHeight: 17 },
  deviceCount: { fontSize: FONT_SIZE.xs, fontWeight: "700" },
  savedList: { gap: SPACING.sm },
  savedDeviceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
  },
  deviceCopy: { flex: 1, minWidth: 0, gap: 3 },
  deviceTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
  },
  deviceIcon: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  savedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.xs,
    paddingVertical: 3,
  },
  savedBadgeText: { fontSize: 10, fontWeight: "800" },
  deviceName: {
    flex: 1,
    minWidth: 0,
    fontSize: FONT_SIZE.base,
    fontWeight: "800",
  },
  deviceMeta: { fontSize: FONT_SIZE.xs, fontWeight: "600" },
  deviceStatus: { fontSize: FONT_SIZE.xs },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.xs,
  },
  action: {
    minHeight: 44,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
    maxWidth: "100%",
  },
  actionText: { fontSize: FONT_SIZE.sm, fontWeight: "700", flexShrink: 1 },
  emptyState: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCopy: { flex: 1, gap: SPACING.xs },
  emptyTitle: { fontSize: FONT_SIZE.base, fontWeight: "800" },
  emptyText: {
    fontSize: FONT_SIZE.sm,
    lineHeight: 19,
  },
});

const TV = StyleSheet.create({
  screen: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 8,
    gap: 12,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 20 },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontSize: 36, fontWeight: "800" },
  meta: { fontSize: 17, lineHeight: 24 },
  columns: { flex: 1, minHeight: 0, flexDirection: "row", gap: 20 },
  column: { flex: 1, minWidth: 0, minHeight: 0, gap: 8 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heading: { fontSize: 24, fontWeight: "700" },
  list: { flex: 1 },
  listContent: { gap: 10, padding: 4, paddingBottom: 12 },
  card: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 8 },
  deviceRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontSize: 21, fontWeight: "700" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  action: {
    flexDirection: "row",
    gap: 8,
    minHeight: 54,
    minWidth: 100,
    borderWidth: 3,
    borderRadius: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: { fontSize: 18, fontWeight: "700" },
  empty: {
    minHeight: 132,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  emptyText: { fontSize: 17, lineHeight: 24, textAlign: "center" },
});
