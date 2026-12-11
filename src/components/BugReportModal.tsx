import { useLanguage } from "@/i18n/useLanguage";
import { Message } from "@/i18n/Message";
import React, { useState } from "react";
import { Alert, Linking, Platform, StyleSheet, Text, View } from "react-native";
import * as Application from "expo-application";
import * as Clipboard from "expo-clipboard";
import { Bug, Mail } from "lucide-react-native";
import QRCode from "react-native-qrcode-svg";
import { FocusablePressable } from "@/components/FocusablePressable";
import { useTheme } from "@/hooks/useTheme";
import { AppModal } from "@/components/AppModal";
import { STUDIO_CONTACT_EMAIL, STUDIO_NAME } from "@/constants/studio";

export const BUG_REPORT_EMAIL = STUDIO_CONTACT_EMAIL;
export const REPORT_TYPES = [
  "File transfer",
  "Device discovery / QR pairing",
  "UI / navigation",
  "Crash / performance",
  "Other",
] as const;
type ReportType = (typeof REPORT_TYPES)[number];

export function buildBugReport(
  type: ReportType,
  version: string,
  build: string | null,
) {
  const subject = `[CrossBeam · ${STUDIO_NAME} ${version}] Bug report: ${type}`;
  const body = [
    "Describe what happened:",
    "",
    "Steps to reproduce:",
    "",
    "What did you expect to happen?",
    "",
    "---",
    `App: CrossBeam by ${STUDIO_NAME}`,
    `App version: ${version}`,
    ...(build ? [`Build: ${build}`] : []),
    `Platform: ${Platform.isTV ? "Android TV" : Platform.OS}`,
    `OS version: ${Platform.Version}`,
  ].join("\n");
  return {
    subject,
    body,
    url: `mailto:${BUG_REPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  };
}

export function BugReportModal({
  visible,
  onClose,
  fallbackVersion,
  inline = false,
}: {
  visible: boolean;
  onClose: () => void;
  fallbackVersion: string;
  inline?: boolean;
}) {
  const { colors, isDark } = useTheme();
  const { t } = useLanguage();
  const [selected, setSelected] = useState<ReportType | null>(null);
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState(false);
  const version = Application.nativeApplicationVersion ?? fallbackVersion;
  const report = selected
    ? buildBugReport(selected, version, Application.nativeBuildVersion)
    : null;

  const close = () => {
    setSelected(null);
    setFailed(false);
    onClose();
  };

  const openMail = async () => {
    if (!report || opening) return;
    setOpening(true);
    try {
      await Linking.openURL(report.url);
      close();
    } catch {
      setFailed(true);
    } finally {
      setOpening(false);
    }
  };

  const copyReport = async () => {
    if (!report) return;
    try {
      await Clipboard.setStringAsync(
        `To: ${BUG_REPORT_EMAIL}\nSubject: ${report.subject}\n\n${report.body}`,
      );
      Alert.alert(
        t("Report copied"),
        t("Paste it into your email app to send."),
      );
    } catch {
      Alert.alert(
        t("Couldn't copy report"),
        t("Email {email} instead.", { email: BUG_REPORT_EMAIL }),
      );
    }
  };

  return (
    <AppModal
      visible={visible}
      inline={inline}
      onClose={close}
      title={t("Report a bug")}
      icon={Bug}
      subtitle={`${STUDIO_NAME} · CrossBeam ${version}`}
      preferCloseFocus={false}
      footer={
        <FocusablePressable
          disabled={!report || opening}
          onPress={openMail}
          style={[
            S.send,
            {
              backgroundColor: colors.accent,
              opacity: !report || opening ? 0.5 : 1,
            },
          ]}
          focusedStyle={{ borderColor: colors.textPrimary, borderWidth: 3 }}
        >
          <Mail size={20} color="#FFFFFF" />
          <Message
            style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 16 }}
            message={opening ? "Opening…" : "Open email app"}
          />
        </FocusablePressable>
      }
    >
      <Message
        style={{ color: colors.textSecondary }}
        message="Choose the type of problem you experienced."
      />
      <View style={Platform.isTV ? S.tvOptions : S.options}>
        {REPORT_TYPES.map((type, index) => (
          <FocusablePressable
            key={type}
            hasTVPreferredFocus={Platform.isTV && index === 0}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected === type }}
            onPress={() => {
              setSelected(type);
              setFailed(false);
            }}
            style={[
              S.option,
              {
                borderColor: selected === type ? colors.accent : colors.border,
                backgroundColor:
                  selected === type ? colors.accentHighlight : colors.surface,
              },
            ]}
            focusedStyle={{
              borderColor: colors.accentLight,
              borderWidth: 3,
              ...(isDark ? { shadowOpacity: 0, elevation: 0 } : {}),
            }}
          >
            <Message
              style={{
                color: colors.textPrimary,
                fontSize: Platform.isTV ? 18 : 15,
                fontWeight: "600",
              }}
              message={type}
            />
          </FocusablePressable>
        ))}
      </View>
      {report && (
        <>
          <Text selectable style={{ color: colors.textSecondary }}>
            {t("Subject")}: {report.subject}
          </Text>
          {Platform.isTV && (
            <View style={S.qrRow}>
              <View style={S.qr}>
                <QRCode
                  value={report.url}
                  size={Platform.isTV ? 220 : 148}
                  color="#087DCE"
                  backgroundColor="#FFFFFF"
                  enableLinearGradient
                  linearGradient={["#087DCE", "#13C8E8"]}
                  quietZone={12}
                  ecl="H"
                />
              </View>
              <Message
                style={{ flex: 1, color: colors.textSecondary }}
                message="Scan with your phone to open a prepared email."
              />
            </View>
          )}
        </>
      )}
      {failed && (
        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.textPrimary }}>
            {t(
              "No email app could be opened. Copy the report and send it to {email}.",
              { email: BUG_REPORT_EMAIL },
            )}
          </Text>
          <FocusablePressable
            onPress={copyReport}
            style={[S.option, { borderColor: colors.borderStrong }]}
          >
            <Text style={{ color: colors.textPrimary }}>
              {t("Copy report")}
            </Text>
          </FocusablePressable>
        </View>
      )}
      <Text style={{ color: colors.textMuted, fontSize: 12 }}>
        {t(
          "Only app version, build and platform details are prefilled. You review and send the email yourself.",
        )}
      </Text>
      <Text style={[S.studioFootnote, { color: colors.textMuted }]}>
        {STUDIO_NAME} · Independed by Nature.
      </Text>
    </AppModal>
  );
}

const S = StyleSheet.create({
  options: { gap: 8 },
  tvOptions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  option: {
    minHeight: Platform.isTV ? 54 : 46,
    borderWidth: 3,
    borderRadius: 12,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  send: {
    minHeight: 50,
    borderWidth: 3,
    borderColor: "transparent",
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  qrRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  qr: {
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#D7EEF8",
  },
  studioFootnote: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
    textAlign: "center",
  },
});
