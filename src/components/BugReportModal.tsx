import React, { useState } from "react";
import { Alert, Linking, Modal, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import * as Application from "expo-application";
import * as Clipboard from "expo-clipboard";
import { Bug, Mail, X } from "lucide-react-native";
import QRCode from "react-native-qrcode-svg";
import { FocusablePressable } from "@/components/FocusablePressable";
import { useTheme } from "@/hooks/useTheme";
import { useMotion } from "@/theme/motion";

export const BUG_REPORT_EMAIL = "e.williamsmarks2000@gmail.com";
export const REPORT_TYPES = [
  "File transfer",
  "Device discovery / QR pairing",
  "UI / navigation",
  "Crash / performance",
  "Other",
] as const;
type ReportType = (typeof REPORT_TYPES)[number];

export function buildBugReport(type: ReportType, version: string, build: string | null) {
  const subject = `[CrossBeam ${version}] Bug report: ${type}`;
  const body = [
    "Describe what happened:",
    "",
    "Steps to reproduce:",
    "",
    "What did you expect to happen?",
    "",
    "---",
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

export function BugReportModal({ visible, onClose, fallbackVersion }: {
  visible: boolean; onClose: () => void; fallbackVersion: string;
}) {
  const { colors } = useTheme();
  const { reduceMotion } = useMotion();
  const [selected, setSelected] = useState<ReportType | null>(null);
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState(false);
  const version = Application.nativeApplicationVersion ?? fallbackVersion;
  const report = selected ? buildBugReport(selected, version, Application.nativeBuildVersion) : null;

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
      await Clipboard.setStringAsync(`To: ${BUG_REPORT_EMAIL}\nSubject: ${report.subject}\n\n${report.body}`);
      Alert.alert("Report copied", "Paste it into your email app to send.");
    } catch {
      Alert.alert("Couldn't copy report", `Email ${BUG_REPORT_EMAIL} instead.`);
    }
  };

  return (
    <Modal visible={visible} transparent animationType={reduceMotion ? "none" : "fade"} onRequestClose={close}>
      <View style={S.overlay}>
        <View style={[S.card, Platform.isTV && S.tvCard, { backgroundColor: colors.backgroundElevated, borderColor: colors.borderStrong }]}>
          <View style={S.header}>
            <Bug size={24} color={colors.accentLight} />
            <View style={{ flex: 1 }}>
              <Text style={[S.title, { color: colors.textPrimary }]}>Report a bug</Text>
              <Text style={{ color: colors.textSecondary }}>CrossBeam {version}</Text>
            </View>
            <FocusablePressable accessibilityLabel="Close bug report" onPress={close} style={S.close}>
              <X size={22} color={colors.textPrimary} />
            </FocusablePressable>
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={S.content}>
            <Text style={{ color: colors.textSecondary }}>Choose the type of problem you experienced.</Text>
            <View style={Platform.isTV ? S.tvOptions : S.options}>
              {REPORT_TYPES.map((type, index) => (
                <FocusablePressable key={type} hasTVPreferredFocus={Platform.isTV && index === 0}
                  accessibilityRole="radio" accessibilityState={{ checked: selected === type }}
                  onPress={() => { setSelected(type); setFailed(false); }}
                  style={[S.option, { borderColor: selected === type ? colors.accent : colors.border,
                    backgroundColor: selected === type ? colors.accentHighlight : colors.surface }]}
                  focusedStyle={{ borderColor: colors.accentLight, borderWidth: 3 }}>
                  <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "600" }}>{type}</Text>
                </FocusablePressable>
              ))}
            </View>
            {report && (
              <>
                <Text selectable style={{ color: colors.textSecondary }}>Subject: {report.subject}</Text>
                {Platform.isTV && (
                  <View style={S.qrRow}>
                    <View style={S.qr}><QRCode value={report.url} size={148} /></View>
                    <Text style={{ flex: 1, color: colors.textSecondary }}>Scan with your phone to open a prepared email.</Text>
                  </View>
                )}
              </>
            )}
            {failed && (
              <View style={{ gap: 8 }}>
                <Text style={{ color: colors.textPrimary }}>No email app could be opened. Copy the report and send it to {BUG_REPORT_EMAIL}.</Text>
                <FocusablePressable onPress={copyReport} style={[S.option, { borderColor: colors.borderStrong }]}>
                  <Text style={{ color: colors.textPrimary }}>Copy report</Text>
                </FocusablePressable>
              </View>
            )}
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>Only app version, build and platform details are prefilled. You review and send the email yourself.</Text>
          </ScrollView>
          <FocusablePressable disabled={!report || opening} onPress={openMail}
            style={[S.send, { backgroundColor: colors.accent, opacity: !report || opening ? 0.5 : 1 }]}
            focusedStyle={{ borderColor: colors.textPrimary, borderWidth: 3 }}>
            <Mail size={20} color="#FFFFFF" />
            <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 16 }}>{opening ? "Opening…" : "Open email app"}</Text>
          </FocusablePressable>
        </View>
      </View>
    </Modal>
  );
}

const S = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "#0009", alignItems: "center", justifyContent: "center", padding: 20 },
  card: { width: "100%", maxWidth: 480, maxHeight: "90%", borderWidth: 1, borderRadius: 24, padding: 20, gap: 16 },
  tvCard: { maxWidth: 760, padding: 20 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { fontSize: 22, fontWeight: "800" },
  close: { width: 44, height: 44, borderWidth: 2, borderColor: "transparent", borderRadius: 12, alignItems: "center", justifyContent: "center" },
  content: { gap: 12, paddingBottom: 4 },
  options: { gap: 8 },
  tvOptions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  option: { minHeight: 46, borderWidth: 3, borderRadius: 12, justifyContent: "center", paddingHorizontal: 12, paddingVertical: 8 },
  send: { minHeight: 50, borderWidth: 3, borderColor: "transparent", borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  qrRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  qr: { backgroundColor: "#FFFFFF", padding: 10, borderRadius: 8 },
});
