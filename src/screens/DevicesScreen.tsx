import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  Check,
  Monitor,
  PlusCircle,
  Send,
  ShieldCheck,
  Smartphone,
  Trash2,
  Tv,
} from "lucide-react-native";

import { GlassCard } from "@/components/GlassCard";
import { useTheme } from "@/hooks/useTheme";
import {
  getTrustedDevices,
  removeTrustedDevice,
  saveDevice,
} from "@/store/database";
import { Device } from "@/types/domain";
import { formatDate } from "@/utils/helpers";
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
      <Text style={[S.actionText, { color }]}>{label}</Text>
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

export function DevicesScreen({
  onPairDevice,
  nearby,
  scrollToTopRequest = 0,
}: Props) {
  const { colors } = useTheme();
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
  const handleRefresh = () => {
    void loadData();
    nearby?.onRefresh();
  };

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const saveNearbyDevice = async (device: Device) => {
    if (await saveDevice({ ...device, isTrusted: true })) {
      await loadData();
    } else {
      Alert.alert("Couldn’t save device", "Try saving the device again.");
    }
  };

  const confirmRemove = (device: Device) => {
    Alert.alert(
      "Remove saved device?",
      `Remove ${device.name} from your saved devices.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            if (await removeTrustedDevice(device.id)) {
              await loadData();
            } else {
              Alert.alert(
                "Couldn’t remove device",
                "Try removing the device again.",
              );
            }
          },
        },
      ],
    );
  };

  return (
    <ScrollView
      ref={scrollView}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={S.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing || Boolean(nearby?.isRefreshing)}
          onRefresh={handleRefresh}
          tintColor={colors.accent}
        />
      }
    >
      <View style={S.header}>
        <View style={S.headerCopy}>
          <Text style={[S.title, { color: colors.textPrimary }]}>Devices</Text>
          <Text style={[S.subtitle, { color: colors.textSecondary }]}>
            {nearby
              ? "Find nearby devices, then save the ones you use often."
              : "Manage devices you've chosen to remember."}
          </Text>
        </View>
        {!nearby && !Platform.isTV && (
          <FocusablePressable
            onPress={onPairDevice}
            style={[S.pairButton, { backgroundColor: colors.accent }]}
          >
            <PlusCircle size={18} color="#FFFFFF" strokeWidth={2.4} />
            <Text style={S.pairText}>Add</Text>
          </FocusablePressable>
        )}
      </View>

      {nearby && (
        <View style={S.nearbySection}>
          <NearbyDevicesSection
            {...nearby}
            devices={nearby.devices.map((peer) => ({
              ...peer,
              isTrusted: devices.some((saved) => saved.id === peer.id),
            }))}
            onSaveDevice={saveNearbyDevice}
            compact
            onScanQr={Platform.isTV ? undefined : onPairDevice}
          />
        </View>
      )}
      <View style={S.sectionHeader}>
        <View style={S.sectionCopy}>
          <Text
            accessibilityRole="header"
            style={[S.sectionTitle, { color: colors.textPrimary }]}
          >
            Saved
          </Text>
          <Text style={[S.sectionSubtitle, { color: colors.textSecondary }]}>
            Quick access to trusted devices.
          </Text>
        </View>
        <Text style={[S.deviceCount, { color: colors.textMuted }]}>
          {devices.length} saved
        </Text>
      </View>

      {devices.length === 0 ? (
        <GlassCard padding={SPACING.md}>
          <View style={S.emptyState}>
            <View
              style={[S.emptyIcon, { backgroundColor: colors.accentHighlight }]}
            >
              <ShieldCheck
                size={26}
                color={colors.accentLight}
                strokeWidth={2.2}
              />
            </View>
            <View style={S.emptyCopy}>
              <Text style={[S.emptyTitle, { color: colors.textPrimary }]}>
                {refreshing ? "Loading saved devices…" : "Nothing saved yet"}
              </Text>
              <Text style={[S.emptyText, { color: colors.textSecondary }]}>
                {nearby
                  ? "Tap Save beside a nearby device to keep it here."
                  : "Add a device to make it easy to find next time."}
              </Text>
            </View>
          </View>
        </GlassCard>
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
              ? deviceReadinessLabel(liveDevice)
              : nearby?.discoveryEnabled
                ? "Not seen nearby"
                : "Search nearby to connect";
            const profilePhoto =
              liveDevice?.profilePhoto ?? device.profilePhoto;
            return (
              <GlassCard key={device.id} padding={SPACING.md}>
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
                        style={[S.deviceName, { color: colors.textPrimary }]}
                        numberOfLines={1}
                      >
                        {name}
                      </Text>
                      <View
                        style={[
                          S.savedBadge,
                          { backgroundColor: colors.successMuted },
                        ]}
                      >
                        <Check
                          size={12}
                          color={colors.success}
                          strokeWidth={2.8}
                        />
                        <Text
                          style={[S.savedBadgeText, { color: colors.success }]}
                        >
                          Saved
                        </Text>
                      </View>
                    </View>
                    <Text
                      style={[S.deviceMeta, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {platformLabel[device.platform]}
                    </Text>
                    <Text
                      style={[S.deviceStatus, { color: colors.textMuted }]}
                      numberOfLines={1}
                    >
                      {readiness}
                    </Text>
                    <Text
                      style={[S.deviceStatus, { color: colors.textMuted }]}
                      numberOfLines={1}
                    >
                      Saved {formatDate(device.lastSeenAt)}
                    </Text>
                  </View>
                </View>
                <View style={[S.actions, { borderTopColor: colors.border }]}>
                  {nearby?.onSelectDevice &&
                    liveDevice &&
                    canSendTo(liveDevice) && (
                      <DeviceAction
                        label="Send"
                        icon={Send}
                        tone="primary"
                        onPress={() => nearby.onSelectDevice?.(liveDevice.id)}
                        accessibilityLabel={`Send to ${name}`}
                      />
                    )}
                  <DeviceAction
                    label="Remove"
                    icon={Trash2}
                    tone="danger"
                    onPress={() => confirmRemove(device)}
                    accessibilityLabel={`Remove ${device.name}`}
                  />
                </View>
              </GlassCard>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const S = StyleSheet.create({
  container: { gap: SPACING.md, paddingBottom: SPACING.lg },
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: SPACING.md,
  },
  headerCopy: { flex: 1, gap: SPACING.xs },
  title: {
    fontSize: FONT_SIZE.xxl,
    fontWeight: "800",
    marginBottom: SPACING.xs,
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
  sectionCopy: { flex: 1, gap: 2 },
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
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: SPACING.sm,
    paddingTop: SPACING.md,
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
    minHeight: 96,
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
