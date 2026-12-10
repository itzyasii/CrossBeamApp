import { Message } from "@/i18n/Message";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useLanguage } from "@/i18n/useLanguage";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import {
  Activity,
  FolderOpen,
  QrCode,
  ChevronDown,
  Bell,
  Database,
  Eye,
  LockKeyhole,
  ShieldCheck,
  Wifi,
  Palette,
  Moon,
  Sun,
  Monitor,
  VibrateIcon,
  Volume2,
} from "lucide-react-native";

import { GlassCard } from "@/components/GlassCard";
import { ProfileEditor } from "@/components/ProfileEditor";
import { useTheme } from "@/hooks/useTheme";
import { useBiometrics } from "@/hooks/useBiometrics";
import * as LocalAuthentication from "expo-local-authentication";
import { FocusablePressable } from "@/components/FocusablePressable";
import { MotionView } from "@/components/MotionView";
import { FONT_SIZE, RADIUS, SPACING } from "@/theme/colors";
import { useAppStore } from "@/store";
import { haptics } from "@/services/haptics";
import {
  DiagnosticsReport,
  platformFeatureService,
} from "@/services/platformFeatureService";
import { formatBytes } from "@/utils/helpers";
import { getDefaultDeviceName } from "@/utils/platform";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { useAlwaysReady, configureAlwaysReady } from "@/hooks/useAlwaysReady";

const SettingRow = ({
  icon: Icon,
  title,
  description,
  value,
  onValueChange,
  disabled,
}: {
  icon: any;
  title: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  return (
    <FocusablePressable
      accessibilityRole="switch"
      accessibilityLabel={t(title)}
      accessibilityHint={t(description)}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => {
        void haptics.light();
        onValueChange(!value);
      }}
      style={[S.settingRow, disabled && { opacity: 0.55 }]}
    >
      <View style={[S.iconBox, { backgroundColor: colors.accentHighlight }]}>
        <Icon size={18} color={colors.accent} strokeWidth={2.4} />
      </View>
      <View style={S.settingCopy}>
        <Message
          style={[S.settingTitle, { color: colors.textPrimary }]}
          message={title}
        />
        <Message
          style={[S.settingDescription, { color: colors.textSecondary }]}
          message={description}
        />
      </View>
      <View
        style={{ direction: "ltr" }}
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        <Switch
          value={value}
          disabled={disabled}
          trackColor={{ false: colors.borderStrong, true: colors.accent }}
          thumbColor="#FFFFFF"
        />
      </View>
    </FocusablePressable>
  );
};

const SettingsScreenImpl = ({
  onClearHistory,
}: {
  onClearHistory: () => Promise<void>;
}) => {
  const { colors, themePreference } = useTheme();
  const alwaysReady = useAlwaysReady();
  const { t, count, rtl } = useLanguage();
  const setThemePreference = useAppStore((state) => state.setThemePreference);
  const tvKeepAwake = useAppStore((state) => state.tvKeepAwake);
  const tvReceiptTimeout = useAppStore((state) => state.tvReceiptTimeout);
  const setTvReceiptTimeout = useAppStore((state) => state.setTvReceiptTimeout);
  const tvShowPairingQr = useAppStore((state) => state.tvShowPairingQr);
  const tvIncomingSound = useAppStore((state) => state.tvIncomingSound);
  const biometricLockEnabled = useAppStore(
    (state) => state.biometricLockEnabled,
  );
  const setBiometricLock = useAppStore((state) => state.setBiometricLock);
  const enableNotifications = useAppStore((state) => state.enableNotifications);
  const enableMeteredNetworks = useAppStore(
    (state) => state.enableMeteredNetworks,
  );
  const hapticsEnabled = useAppStore((state) => state.hapticsEnabled);
  const notificationSound = useAppStore((state) => state.notificationSound);
  const touchSounds = useAppStore((state) => state.touchSounds);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const resetLocalData = useAppStore((state) => state.resetLocalData);
  const profileName = useAppStore((state) => state.profileName);
  const profilePhotoUri = useAppStore((state) => state.profilePhotoUri);
  const profileVisible = useAppStore((state) => state.profileVisible);
  const saveProfile = useAppStore((state) => state.saveProfile);
  const { authenticate, isAuthenticating } = useBiometrics();
  const [diagnostics, setDiagnostics] = useState<DiagnosticsReport | null>(
    null,
  );
  const [showDiagnostics, setShowDiagnostics] = useState(
    Platform.OS !== "android",
  );
  const [profileNameDraft, setProfileNameDraft] = useState(profileName);
  const [profilePhotoDraft, setProfilePhotoDraft] = useState(profilePhotoUri);
  const [profileVisibleDraft, setProfileVisibleDraft] =
    useState(profileVisible);
  const [savingProfile, setSavingProfile] = useState(false);
  const [languageListTouchActive, setLanguageListTouchActive] = useState(false);

  useEffect(() => {
    setProfileNameDraft(profileName);
    setProfilePhotoDraft(profilePhotoUri);
    setProfileVisibleDraft(profileVisible);
  }, [profileName, profilePhotoUri, profileVisible]);

  useEffect(() => {
    let mounted = true;
    void platformFeatureService
      .getDiagnostics()
      .then((report) => {
        if (mounted) setDiagnostics(report);
      })
      .catch((error) =>
        console.warn("[Settings] Could not load diagnostics:", error),
      );
    return () => {
      mounted = false;
    };
  }, []);

  const clearLocalData = () => {
    void haptics.warning();
    Alert.alert(
      t("Clear app data?"),
      t(
        "This removes your settings and sharing history. Your files won't be deleted.",
      ),
      [
        { text: t("Cancel"), style: "cancel" },
        {
          text: t("Clear"),
          style: "destructive",
          onPress: () => {
            void haptics.error();
            void (async () => {
              if (Platform.isTV)
                await configureAlwaysReady(false).catch(() => {});
              await resetLocalData();
              await onClearHistory();
            })();
          },
        },
      ],
    );
  };

  const handleThemeChange = (pref: "system" | "light" | "dark") => {
    void haptics.medium();
    void setThemePreference(pref);
  };

  const handleSaveProfile = async (): Promise<boolean> => {
    if (savingProfile) return false;
    setSavingProfile(true);
    try {
      await saveProfile({
        profileName: profileNameDraft,
        profilePhotoUri: profilePhotoDraft,
        profileVisible: profileVisibleDraft,
        profileSetupComplete: true,
      });
      Alert.alert(
        t("Profile saved"),
        t("Your device profile has been updated."),
      );
      return true;
    } catch (error) {
      console.error("[Settings] Could not update device profile:", error);
      Alert.alert(
        t("Profile update incomplete"),
        t("Some details may not have been saved or shared. Please try again."),
      );
      return false;
    } finally {
      setSavingProfile(false);
    }
  };

  const changeAppLock = async (enabled: boolean) => {
    if (enabled) {
      const level = await LocalAuthentication.getEnrolledLevelAsync().catch(
        () => LocalAuthentication.SecurityLevel.NONE,
      );
      if (level === LocalAuthentication.SecurityLevel.NONE) {
        Alert.alert(
          t("Set up your device screen lock"),
          t(
            "Add a PIN, passcode, or biometric in your device settings before enabling App lock.",
          ),
        );
        return;
      }
      if (!(await authenticate(t("Enable App lock")))) return;
    }
    await setBiometricLock(enabled);
  };

  const headerSection = (
    <View style={S.header}>
      <Message
        style={[S.title, { color: colors.textPrimary }]}
        message="Settings"
      />
      <Message
        style={[S.subtitle, { color: colors.textSecondary }]}
        message={
          Platform.isTV
            ? "Manage sharing and preferences on this TV."
            : "Make CrossBeam work your way."
        }
      />
    </View>
  );

  const alwaysReadySection = Platform.isTV && (
    <View style={S.section}>
      <Message
        style={[S.sectionLabel, { color: colors.textMuted }]}
        message="ALWAYS READY"
      />
      <GlassCard accentBorder padding={0}>
        <SettingRow
          icon={Wifi}
          title="Always Ready"
          description="Stay available and receive files when CrossBeam is minimized."
          value={alwaysReady.enabled}
          disabled={alwaysReady.busy}
          onValueChange={(value) => void alwaysReady.change(value)}
        />
        <Message
          style={[
            S.settingDescription,
            {
              color: alwaysReady.running
                ? colors.success
                : colors.textSecondary,
              paddingHorizontal: SPACING.lg,
              paddingBottom: SPACING.md,
            },
          ]}
          message={
            alwaysReady.running
              ? "Background receiver active"
              : alwaysReady.enabled
                ? "Receiver not running. Toggle off and on to retry."
                : "Background receiver off"
          }
        />
        <View style={[S.divider, { backgroundColor: colors.border }]} />
        <SettingRow
          icon={Monitor}
          title="Start after TV reboot"
          description="Restore Always Ready automatically after Android finishes starting."
          value={Boolean(alwaysReady.startOnBoot)}
          disabled={!alwaysReady.enabled || alwaysReady.busy}
          onValueChange={(value) => void alwaysReady.changeBoot(value)}
        />
        <View style={[S.divider, { backgroundColor: colors.border }]} />
        <SettingRow
          icon={Monitor}
          title="Floating approval requests"
          description={
            alwaysReady.overlay.enabled && !alwaysReady.overlay.granted
              ? "Permission not granted. Toggle off and on to open Android settings again."
              : "Optional: show remote-controlled incoming requests over other TV apps."
          }
          value={alwaysReady.enabled && alwaysReady.overlay.enabled}
          disabled={!alwaysReady.enabled || alwaysReady.busy}
          onValueChange={(value) => void alwaysReady.changeOverlay(value)}
        />
      </GlassCard>
    </View>
  );

  const identitySummarySection = (
    <GlassCard animate accentBorder>
      <View style={S.nodeHeader}>
        <View
          style={[S.nodeAvatar, { backgroundColor: colors.accentHighlight }]}
        >
          <ShieldCheck size={30} color={colors.accent} strokeWidth={2.2} />
        </View>
        <View style={S.nodeCopy}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "baseline",
              flexWrap: "wrap",
              gap: 6,
            }}
          >
            <Message
              style={[S.nodeTitle, { color: colors.textPrimary }]}
              message={Platform.isTV ? "This TV" : "This Device"}
            />
            {Platform.isTV && (
              <Text
                style={[
                  S.nodeTitle,
                  { color: colors.textSecondary, fontWeight: "600" },
                ]}
              >
                · {getDefaultDeviceName()}
              </Text>
            )}
          </View>
          <Message
            style={[S.nodeMeta, { color: colors.textSecondary }]}
            message="Files stay between your devices"
          />
        </View>
        <View
          style={[
            S.statusPill,
            {
              backgroundColor: colors.successMuted,
              borderColor: `${colors.success}55`,
            },
          ]}
        >
          <Message
            style={[S.statusText, { color: colors.success }]}
            message="LOCAL"
          />
        </View>
      </View>
    </GlassCard>
  );

  const receivingSection = Platform.isTV && (
    <View style={S.section}>
      <Message
        style={[S.sectionLabel, { color: colors.textMuted }]}
        message="TV RECEIVING"
      />
      <GlassCard padding={0}>
        <SettingRow
          icon={Monitor}
          title="Keep screen awake"
          description="Keep this TV awake while CrossBeam is open."
          value={tvKeepAwake}
          onValueChange={(value) => void updateSettings("tvKeepAwake", value)}
        />
        <View style={[S.divider, { backgroundColor: colors.border }]} />
        <SettingRow
          icon={QrCode}
          title="Show pairing QR on Home"
          description="Display the pairing code automatically. You can still reveal it manually."
          value={tvShowPairingQr}
          onValueChange={(value) =>
            void updateSettings("tvShowPairingQr", value)
          }
        />
        <View style={[S.divider, { backgroundColor: colors.border }]} />
        <SettingRow
          icon={Bell}
          title="Incoming transfer sounds"
          description="Play a short notification sound when a transfer requests approval."
          value={tvIncomingSound}
          onValueChange={(value) =>
            void updateSettings("tvIncomingSound", value)
          }
        />
        <View style={[S.divider, { backgroundColor: colors.border }]} />
        <View style={{ padding: SPACING.lg, gap: SPACING.sm }}>
          <Message
            style={[S.settingTitle, { color: colors.textPrimary }]}
            message="Recent receipt timeout"
          />
          <Message
            style={[S.settingDescription, { color: colors.textSecondary }]}
            message="How long newly received files stay visible on Home."
          />
          <View style={S.themeToggleContainer}>
            {([5, 10, 15, 30] as const).map((seconds) => {
              const selected = tvReceiptTimeout === seconds;
              return (
                <FocusablePressable
                  key={seconds}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() =>
                    void setTvReceiptTimeout(seconds).catch(() =>
                      Alert.alert(
                        t("Couldn't save preference"),
                        t("Try again."),
                      ),
                    )
                  }
                  style={[
                    S.themeOption,
                    {
                      minHeight: 44,
                      backgroundColor: selected
                        ? colors.accent
                        : colors.surfaceHover,
                    },
                  ]}
                >
                  <Text
                    style={[
                      S.themeOptionText,
                      { color: selected ? "#FFFFFF" : colors.textPrimary },
                    ]}
                  >
                    {count("{count} sec", seconds)}
                  </Text>
                </FocusablePressable>
              );
            })}
          </View>
        </View>
        <View style={[S.divider, { backgroundColor: colors.border }]} />
        <FocusablePressable
          accessibilityRole="button"
          accessibilityLabel={t("Open received files folder")}
          style={S.settingRow}
          onPress={() =>
            void nativeCrossBeam
              .openReceivedDirectory("")
              .catch(() =>
                Alert.alert(
                  t("Folder unavailable"),
                  t(
                    "Use a file manager to open Download/CrossBeam, or open individual files from History.",
                  ),
                ),
              )
          }
        >
          <View
            style={[S.iconBox, { backgroundColor: colors.accentHighlight }]}
          >
            <FolderOpen size={18} color={colors.accent} />
          </View>
          <View style={S.settingCopy}>
            <Message
              style={[S.settingTitle, { color: colors.textPrimary }]}
              message="Received files folder"
            />
            <Text
              style={[S.settingDescription, { color: colors.textSecondary }]}
            >
              Download/CrossBeam
            </Text>
          </View>
          <Message
            style={{ color: colors.accent, fontWeight: "800" }}
            message="Open"
          />
        </FocusablePressable>
      </GlassCard>
    </View>
  );

  const profileSection = (
    <View style={S.section}>
      <Message
        style={[S.sectionLabel, { color: colors.textMuted }]}
        message={Platform.isTV ? "TV IDENTITY" : "YOUR PROFILE"}
      />
      <GlassCard padding={SPACING.lg}>
        <ProfileEditor
          name={profileNameDraft}
          photoUri={profilePhotoDraft}
          visible={profileVisibleDraft}
          onNameChange={setProfileNameDraft}
          onPhotoChange={setProfilePhotoDraft}
          onVisibilityChange={setProfileVisibleDraft}
        />
        <FocusablePressable
          blurOnSuccess
          accessibilityRole="button"
          disabled={savingProfile}
          onPress={handleSaveProfile}
          style={[S.saveProfileButton, { backgroundColor: colors.accent }]}
        >
          <Message
            style={S.saveProfileText}
            message={
              savingProfile
                ? "Saving…"
                : Platform.isTV
                  ? "Save TV profile"
                  : "Save profile"
            }
          />
        </FocusablePressable>
      </GlassCard>
    </View>
  );

  const diagnosticsSection = diagnostics && (
    <View style={S.section}>
      <Message
        style={[S.sectionLabel, { color: colors.textMuted }]}
        message={Platform.OS === "android" ? "HELP" : "STATUS"}
      />
      <GlassCard padding={SPACING.md}>
        {Platform.OS === "android" && (
          <FocusablePressable
            accessibilityState={{ expanded: showDiagnostics }}
            onPress={() => setShowDiagnostics((visible) => !visible)}
            style={[
              S.diagnosticItem,
              { padding: SPACING.md, justifyContent: "space-between" },
            ]}
          >
            <Message
              style={[S.settingTitle, { color: colors.textPrimary }]}
              message="Connection diagnostics"
            />
            <ChevronDown size={18} color={colors.accent} />
          </FocusablePressable>
        )}
        {showDiagnostics && (
          <MotionView animateExit>
            <View style={S.diagnosticsGrid}>
              {[
                {
                  label: "Device",
                  value: getDefaultDeviceName(),
                },
                {
                  label: "Nearby sharing",
                  value: t(
                    diagnostics.nativeAvailable
                      ? Platform.OS === "android"
                        ? "Available"
                        : "Ready"
                      : "Not available",
                  ),
                },
                {
                  label: "Wi-Fi",
                  value: t(
                    diagnostics.isWifiConnected ? "Connected" : "Inactive",
                  ),
                },
                {
                  label: "Space available",
                  value: formatBytes(diagnostics.freeDiskBytes),
                },
              ].map((item) => (
                <View key={item.label} style={S.diagnosticItem}>
                  <View
                    style={[
                      S.iconBox,
                      { backgroundColor: colors.surfaceHover },
                    ]}
                  >
                    <Activity
                      size={17}
                      color={colors.accent}
                      strokeWidth={2.4}
                    />
                  </View>
                  <View style={S.settingCopy}>
                    <Message
                      style={[S.footerLabel, { color: colors.textMuted }]}
                      message={item.label}
                    />
                    <Text
                      style={[S.settingTitle, { color: colors.textPrimary }]}
                    >
                      {item.value}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
            {diagnostics.blockedPermissions.length > 0 && (
              <View style={S.blockedList}>
                {diagnostics.blockedPermissions.map((item) => (
                  <Text
                    key={item}
                    style={[S.blockedText, { color: colors.warning }]}
                  >
                    {item}
                  </Text>
                ))}
              </View>
            )}
          </MotionView>
        )}
      </GlassCard>
    </View>
  );

  const languageSection = (
    <View style={S.section}>
      <Message
        style={[S.sectionLabel, { color: colors.textMuted }]}
        message="Language"
      />
      <LanguagePicker onListTouchChange={setLanguageListTouchActive} />
    </View>
  );

  const appearanceSection = (
    <View style={S.section}>
      <Message
        style={[S.sectionLabel, { color: colors.textMuted }]}
        message="APPEARANCE"
      />
      <GlassCard padding={SPACING.md}>
        <View style={S.appearanceRow}>
          <View
            style={[S.iconBox, { backgroundColor: colors.accentHighlight }]}
          >
            <Palette size={18} color={colors.accent} strokeWidth={2.4} />
          </View>
          <View style={S.settingCopy}>
            <Message
              style={[S.settingTitle, { color: colors.textPrimary }]}
              message="Theme"
            />
            <Message
              style={[S.settingDescription, { color: colors.textSecondary }]}
              message="Light, dark or follow system."
            />
          </View>
        </View>
        <View style={S.themeToggleContainer}>
          {[
            { id: "light", icon: Sun, label: "Light" },
            { id: "dark", icon: Moon, label: "Dark" },
            { id: "system", icon: Monitor, label: "System" },
          ].map((t) => {
            const active = themePreference === t.id;
            return (
              <FocusablePressable
                key={t.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => handleThemeChange(t.id as any)}
                style={[
                  S.themeOption,
                  {
                    backgroundColor: active
                      ? colors.accent
                      : colors.surfaceHover,
                  },
                  active && { borderColor: colors.accent },
                ]}
              >
                <t.icon
                  size={16}
                  color={active ? "#FFFFFF" : colors.textSecondary}
                  strokeWidth={2.5}
                />
                <Message
                  style={[
                    S.themeOptionText,
                    { color: active ? "#FFFFFF" : colors.textSecondary },
                  ]}
                  message={t.label}
                />
              </FocusablePressable>
            );
          })}
        </View>
      </GlassCard>
    </View>
  );

  const alertsSection = (
    <View style={S.section}>
      <Message
        style={[S.sectionLabel, { color: colors.textMuted }]}
        message={Platform.isTV ? "ALERTS & REMOTE SOUNDS" : "SOUND & VIBRATION"}
      />
      <GlassCard padding={0}>
        <SettingRow
          icon={Bell}
          title="Sharing alerts"
          description={
            Platform.isTV
              ? "Show alerts for incoming file transfers."
              : Platform.OS === "android"
                ? "Show sharing alerts. Manage alert sounds and vibration in Android notification settings."
                : "Show a notification for incoming transfer requests."
          }
          value={enableNotifications}
          onValueChange={(value) =>
            void updateSettings("enableNotifications", value)
          }
        />
        {Platform.OS !== "android" && (
          <>
            <View style={[S.divider, { backgroundColor: colors.border }]} />
            <SettingRow
              icon={Volume2}
              title="Notification sounds"
              description="Play a sound for sharing alerts."
              value={notificationSound}
              disabled={!enableNotifications}
              onValueChange={(value) =>
                void updateSettings("notificationSound", value)
              }
            />
          </>
        )}
        {!Platform.isTV && Platform.OS !== "web" && (
          <>
            <View style={[S.divider, { backgroundColor: colors.border }]} />
            <SettingRow
              icon={VibrateIcon}
              title="Haptic feedback"
              description="Vibrate for navigation, menus, and transfer feedback."
              value={hapticsEnabled}
              onValueChange={(value) =>
                void updateSettings("hapticsEnabled", value)
              }
            />
          </>
        )}
        {Platform.OS === "android" && (
          <>
            <View style={[S.divider, { backgroundColor: colors.border }]} />
            <SettingRow
              icon={Volume2}
              title={
                Platform.isTV
                  ? "Remote navigation sounds"
                  : "In-app touch sounds"
              }
              description={
                Platform.isTV
                  ? "Play Android navigation sounds when using the remote."
                  : "Play Android's touch sound for buttons and navigation."
              }
              value={touchSounds}
              onValueChange={(value) =>
                void updateSettings("touchSounds", value)
              }
            />
          </>
        )}
      </GlassCard>
    </View>
  );

  const transfersSection = (
    <View style={S.section}>
      <Message
        style={[S.sectionLabel, { color: colors.textMuted }]}
        message="TRANSFERS"
      />
      <GlassCard padding={0}>
        <View style={S.settingRow}>
          <View
            style={[S.iconBox, { backgroundColor: colors.accentHighlight }]}
          >
            <ShieldCheck size={18} color={colors.accentLight} />
          </View>
          <View style={S.settingCopy}>
            <Message
              style={[S.settingTitle, { color: colors.textPrimary }]}
              message="Trusted senders"
            />
            <Message
              style={[S.settingDescription, { color: colors.textSecondary }]}
              message="On Android, choose Accept & always allow on a verified incoming transfer. Remove the sender from Saved devices to revoke automatic receiving."
            />
          </View>
        </View>
        <View style={[S.divider, { backgroundColor: colors.border }]} />
        <SettingRow
          icon={Wifi}
          title="Use limited networks"
          description="Allow sharing when Android marks the connection as limited."
          value={enableMeteredNetworks}
          onValueChange={(value) =>
            void updateSettings("enableMeteredNetworks", value)
          }
        />
      </GlassCard>
    </View>
  );

  const securitySection = (
    <View style={S.section}>
      <Message
        style={[S.sectionLabel, { color: colors.textMuted }]}
        message="PRIVACY & SECURITY"
      />
      <GlassCard padding={0}>
        {!Platform.isTV && (
          <>
            <SettingRow
              icon={ShieldCheck}
              title="App lock"
              description="Require your device screen lock to open the app."
              value={biometricLockEnabled}
              onValueChange={(enabled) => void changeAppLock(enabled)}
              disabled={isAuthenticating}
            />
            <View style={[S.divider, { backgroundColor: colors.border }]} />
            <SettingRow
              icon={LockKeyhole}
              title="Encrypted sharing"
              description="Coming in a future update. For now, share only with people you trust."
              value={false}
              onValueChange={() => {}}
              disabled
            />
            <View style={[S.divider, { backgroundColor: colors.border }]} />
          </>
        )}
        {Platform.isTV ? (
          <View style={S.settingRow}>
            <View style={[S.iconBox, { backgroundColor: colors.successMuted }]}>
              <ShieldCheck size={18} color={colors.success} />
            </View>
            <View style={S.settingCopy}>
              <Message
                style={[S.settingTitle, { color: colors.textPrimary }]}
                message="File integrity checks"
              />
              <Message
                style={[S.settingDescription, { color: colors.textSecondary }]}
                message="Always on. CrossBeam verifies received files."
              />
            </View>
          </View>
        ) : (
          <SettingRow
            icon={ShieldCheck}
            title="Check received files"
            description="CrossBeam checks every file for damage. This is always on."
            value
            onValueChange={() => {}}
            disabled
          />
        )}
      </GlassCard>
    </View>
  );

  const privacySection = (
    <View style={S.section}>
      <Message
        style={[S.sectionLabel, { color: colors.textMuted }]}
        message="YOUR PRIVACY"
      />
      <GlassCard padding={0}>
        {[
          "Your files aren't uploaded to CrossBeam.",
          "Only nearby devices can appear.",
          "Saved devices stay on this device.",
          "Your sharing history stays here.",
        ].map((line) => (
          <View key={line} style={S.auditRow}>
            <View style={[S.iconBox, { backgroundColor: colors.successMuted }]}>
              <Eye size={17} color={colors.success} strokeWidth={2.4} />
            </View>
            <Message
              style={[S.auditText, { color: colors.textSecondary }]}
              message={line}
            />
          </View>
        ))}
      </GlassCard>
    </View>
  );

  const dataSection = (
    <GlassCard>
      <View style={S.dataRow}>
        <View style={[S.iconBox, { backgroundColor: colors.warningMuted }]}>
          <Database size={18} color={colors.warning} strokeWidth={2.4} />
        </View>
        <View style={S.settingCopy}>
          <Message
            style={[S.settingTitle, { color: colors.textPrimary }]}
            message="App data"
          />
          <Message
            style={[S.settingDescription, { color: colors.textSecondary }]}
            message="Clear saved settings and transfer history."
          />
        </View>
        <FocusablePressable
          onPress={clearLocalData}
          style={[S.clearButton, { borderColor: `${colors.error}55` }]}
        >
          <Message
            style={[S.clearButtonText, { color: colors.error }]}
            message="Clear"
          />
        </FocusablePressable>
      </View>
    </GlassCard>
  );

  const footerSection = (
    <Message
      style={[S.footer, { color: colors.textMuted }]}
      message="CrossBeam · Simple nearby sharing"
    />
  );

  return (
    <ScrollView
      scrollEnabled={!languageListTouchActive}
      nestedScrollEnabled
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ direction: rtl ? "rtl" : "ltr", flex: 1 }}
      contentContainerStyle={[
        S.content,
        Platform.isTV && S.tvContent,
        { direction: rtl ? "rtl" : "ltr" },
      ]}
    >
      {headerSection}
      {identitySummarySection}
      {Platform.isTV ? (
        <>
          {alwaysReadySection}
          {receivingSection}
          {transfersSection}
          {alertsSection}
          {profileSection}
          {appearanceSection}
          {securitySection}
          {privacySection}
          {diagnosticsSection}
          {dataSection}
        </>
      ) : (
        <>
          {profileSection}
          {languageSection}
          {appearanceSection}
          {alertsSection}
          {transfersSection}
          {securitySection}
          {privacySection}
          {diagnosticsSection}
          {dataSection}
        </>
      )}
      {footerSection}
    </ScrollView>
  );
};

export const SettingsScreen = React.memo(SettingsScreenImpl);

import { tvSize } from "@/theme/tv";

const S = StyleSheet.create({
  content: { gap: SPACING.lg, paddingBottom: SPACING.xl },
  tvContent: { gap: 24, paddingHorizontal: 12, paddingBottom: 40 },
  header: { gap: SPACING.xs },
  title: {
    fontSize: tvSize(FONT_SIZE.xxl, 36),
    fontWeight: "900",
    letterSpacing: 0,
  },
  subtitle: {
    fontSize: tvSize(14, 19),
    lineHeight: tvSize(24, 30),
    fontWeight: "500",
  },
  nodeHeader: { flexDirection: "row", alignItems: "center", gap: SPACING.md },
  nodeAvatar: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeCopy: { flex: 1, minWidth: 0, gap: 4 },
  nodeTitle: { fontSize: tvSize(FONT_SIZE.lg, 24), fontWeight: "800" },
  nodeMeta: {
    fontSize: tvSize(14, 19),
    lineHeight: tvSize(23, 29),
    marginTop: 3,
    fontWeight: "500",
  },
  statusPill: {
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 5,
  },
  statusText: {
    textAlign: "center",
    fontSize: tvSize(FONT_SIZE.xs, 15),
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  section: { gap: SPACING.md },
  sectionLabel: {
    fontSize: tvSize(13, 18),
    lineHeight: tvSize(21, 28),
    fontWeight: "900",
    letterSpacing: 0.3,
    marginStart: 4,
  },
  settingRow: {
    minHeight: tvSize(76, 88),
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    padding: SPACING.lg,
  },
  iconBox: {
    width: tvSize(38, 48),
    height: tvSize(38, 48),
    borderRadius: RADIUS.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  settingCopy: { flex: 1, minWidth: 0, gap: 4 },
  settingTitle: {
    fontSize: tvSize(16, 22),
    lineHeight: tvSize(25, 33),
    fontWeight: "700",
  },
  settingDescription: {
    fontSize: tvSize(14, 19),
    lineHeight: tvSize(24, 30),
    fontWeight: "500",
  },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: SPACING.lg },
  dataRow: { flexDirection: "row", alignItems: "center", gap: SPACING.md },
  clearButton: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  clearButtonText: {
    textAlign: "center",
    fontSize: tvSize(FONT_SIZE.sm, 18),
    fontWeight: "800",
  },
  saveProfileButton: {
    minHeight: tvSize(46, 54),
    alignItems: "center",
    justifyContent: "center",
    borderRadius: RADIUS.md,
    marginTop: SPACING.lg,
  },
  saveProfileText: {
    textAlign: "center",
    color: "#FFFFFF",
    fontSize: tvSize(FONT_SIZE.sm, 18),
    fontWeight: "800",
  },
  footer: {
    textAlign: "center",
    fontSize: tvSize(FONT_SIZE.xs, 15),
    paddingVertical: SPACING.sm,
    fontWeight: "600",
  },
  diagnosticsGrid: { padding: SPACING.md, gap: SPACING.sm },
  diagnosticItem: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
  },
  capabilityWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.xs,
    padding: SPACING.md,
  },
  capabilityPill: {
    overflow: "hidden",
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 5,
    fontSize: tvSize(FONT_SIZE.xs, 15),
    fontWeight: "800",
  },
  blockedList: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
    gap: 4,
  },
  blockedText: { fontSize: tvSize(FONT_SIZE.xs, 15), fontWeight: "800" },
  auditRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  auditText: {
    flex: 1,
    fontSize: tvSize(FONT_SIZE.sm, 18),
    lineHeight: tvSize(24, 30),
    fontWeight: "600",
  },
  protocolGrid: { gap: SPACING.sm },
  protocolItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.md,
  },
  footerLabel: { fontSize: 10, fontWeight: "900", letterSpacing: 0.8 },
  footerValue: {
    fontSize: tvSize(FONT_SIZE.sm, 18),
    fontWeight: "800",
    textAlign: "auto",
  },

  appearanceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  themeToggleContainer: {
    direction: "ltr",
    flexDirection: "row",
    gap: SPACING.sm,
  },
  themeOption: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: tvSize(10, 15),
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: "transparent",
  },
  themeOptionText: {
    textAlign: "center",
    flexShrink: 1,
    fontSize: tvSize(13, 18),
    fontWeight: "800",
  },
});
