import { layoutDirection } from "@/i18n/rtl";
import { useLanguage } from "@/i18n/useLanguage";
import { Message } from "@/i18n/Message";
import React, { useEffect, useRef, useState } from "react";
import {
  Modal,
  I18nManager,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import {
  Check,
  ShieldCheck,
  Smartphone,
  X,
  XCircle,
} from "lucide-react-native";

import { useTheme } from "@/hooks/useTheme";
import { FocusablePressable } from "@/components/FocusablePressable";
import { CrossBeamActivity } from "@/components/CrossBeamActivity";
import { MotionView } from "@/components/MotionView";
import { IncomingApprovalRequest } from "@/services/platformFeatureService";
import { formatBytes } from "@/utils/helpers";
import { FONT_SIZE, RADIUS, SPACING } from "@/theme/colors";
import { useMotion } from "@/theme/motion";

type Props = {
  approval: IncomingApprovalRequest | null;
  onAccept: () => void | Promise<void>;
  onReject: () => void | Promise<void>;
  onTrust: () => void | Promise<void>;
};

export function IncomingTransferApprovalModal({
  approval,
  onAccept,
  onReject,
  onTrust,
}: Props) {
  const { colors } = useTheme();
  const { t, count, rtl } = useLanguage();
  const { reduceMotion } = useMotion();
  const physicalAlign = rtl !== I18nManager.isRTL ? "right" : "left";
  const nameAlign = {
    direction: "ltr" as const,
    textAlign: physicalAlign as "right" | "left",
    writingDirection: "auto" as const,
  };
  const copyAlign = {
    ...nameAlign,
    writingDirection: rtl ? ("rtl" as const) : ("ltr" as const),
  };

  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  useEffect(() => {
    busyRef.current = false;
    setBusy(false);
  }, [approval?.transferId]);
  const respond = async (action: () => void | Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await action();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  if (!approval) return null;

  const fileLabel =
    approval.fileNames.length > 1
      ? count("{count} files", approval.fileNames.length, {}, "{count} file")
      : (approval.fileNames[0] ?? t("Unknown file"));

  return (
    <Modal
      visible
      transparent
      animationType={reduceMotion ? "none" : "fade"}
      statusBarTranslucent
      onRequestClose={() => void respond(onReject)}
    >
      <View style={[S.overlay, layoutDirection(rtl)]}>
        {!Platform.isTV && (
          <BlurView
            intensity={70}
            tint="dark"
            style={StyleSheet.absoluteFill}
          />
        )}

        <MotionView
          style={[
            S.modal,
            Platform.isTV && S.tvModal,
            {
              backgroundColor: colors.backgroundElevated,
              borderColor: colors.borderStrong,
            },
          ]}
        >
          <View style={S.header}>
            <View
              style={[S.iconWrap, { backgroundColor: `${colors.accent}22` }]}
            >
              <CrossBeamActivity size={28} repeat={false} />
            </View>
            <View style={S.headerCopy}>
              <Message
                style={[S.title, { color: colors.textPrimary }]}
                message="Files for you"
              />
              <Message
                style={[S.subtitle, { color: colors.textSecondary }]}
                message="Check the sender before accepting"
              />
            </View>
            <FocusablePressable
              accessibilityLabel={t("Decline transfer")}
              disabled={busy}
              onPress={() => void respond(onReject)}
              style={S.closeBtn}
              hitSlop={8}
            >
              <X size={22} color={colors.textSecondary} />
            </FocusablePressable>
          </View>

          <View
            style={[
              S.senderCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                S.senderIcon,
                { backgroundColor: colors.accentHighlight },
              ]}
            >
              <Smartphone
                size={20}
                color={colors.accentLight}
                strokeWidth={2.2}
              />
            </View>
            <View style={S.senderCopy}>
              <Text
                style={[S.senderName, nameAlign, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {approval.fromDevice.name}
              </Text>
              <Text
                style={[
                  S.senderMeta,
                  copyAlign,
                  { color: colors.textSecondary },
                ]}
              >
                {rtl
                  ? `\u2068${fileLabel}\u2069 · \u2068${formatBytes(approval.sizeBytes)}\u2069`
                  : `${fileLabel} · ${formatBytes(approval.sizeBytes)}`}
              </Text>
            </View>
          </View>

          {approval.fileNames.length > 1 && (
            <ScrollView style={S.fileList} nestedScrollEnabled>
              {approval.fileNames.map((fileName, index) => (
                <Text
                  key={`${index}-${fileName}`}
                  style={[S.fileItem, nameAlign, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  • {fileName}
                </Text>
              ))}
            </ScrollView>
          )}

          {approval.storageOk === true && (
            <Message
              style={[S.warningText, { color: colors.success }]}
              message="Enough space available"
            />
          )}
          {approval.storageOk === false && (
            <View
              style={[
                S.warningBox,
                {
                  backgroundColor: `${colors.warning}18`,
                  borderColor: `${colors.warning}44`,
                },
              ]}
            >
              <Message
                style={[S.warningText, { color: colors.warning }]}
                message="You may not have enough space for these files."
              />
            </View>
          )}

          <View style={[S.actions, Platform.isTV && S.tvActions]}>
            <FocusablePressable
              hasTVPreferredFocus={Platform.isTV}
              disabled={busy}
              onPress={() => void respond(onAccept)}
              style={[
                S.primaryBtn,
                Platform.isTV && S.tvButton,
                { backgroundColor: colors.accent },
              ]}
              focusedStyle={{
                borderColor: colors.accentLight,
                borderWidth: 3,
                elevation: 6,
              }}
            >
              <Check size={18} color="#FFFFFF" strokeWidth={2.5} />
              <Message style={S.primaryBtnText} message="Accept" />
            </FocusablePressable>

            {approval.fromDevice.trustedFingerprint && (
              <FocusablePressable
                disabled={busy}
                onPress={() => void respond(onTrust)}
                style={[
                  S.secondaryBtn,
                  Platform.isTV && S.tvButton,
                  {
                    backgroundColor: colors.surfaceHover,
                    borderColor: colors.border,
                  },
                ]}
              >
                <ShieldCheck
                  size={16}
                  color={colors.success}
                  strokeWidth={2.4}
                />
                <Message
                  style={[
                    S.secondaryBtnText,
                    {
                      color: colors.textPrimary,
                      flexShrink: 1,
                      textAlign: "center",
                    },
                  ]}
                  message="Accept & always allow"
                />
              </FocusablePressable>
            )}

            <FocusablePressable
              disabled={busy}
              onPress={() => void respond(onReject)}
              style={[
                S.secondaryBtn,
                Platform.isTV && S.tvButton,
                {
                  backgroundColor: `${colors.error}14`,
                  borderColor: `${colors.error}44`,
                },
              ]}
            >
              <XCircle size={16} color={colors.error} strokeWidth={2.4} />
              <Message
                style={[S.secondaryBtnText, { color: colors.error }]}
                message="Decline"
              />
            </FocusablePressable>
          </View>
        </MotionView>
      </View>
    </Modal>
  );
}

import { tvSize } from "@/theme/tv";

const S = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    padding: SPACING.lg,
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.48)",
  },
  modal: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: SPACING.md,
    maxHeight: "85%",
    width: "100%",
    maxWidth: 480,
  },
  tvModal: { maxWidth: 740, padding: 24, gap: 16 },
  tvActions: { flexDirection: "row", flexWrap: "wrap" },
  tvButton: {
    flex: 1,
    minWidth: 140,
    minHeight: tvSize(48, 54),
    paddingHorizontal: 8,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.md,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCopy: { flex: 1, minWidth: 0, gap: 4 },
  title: { fontSize: tvSize(FONT_SIZE.lg, 24), fontWeight: "900" },
  subtitle: { fontSize: tvSize(FONT_SIZE.sm, 18), lineHeight: tvSize(24, 29) },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  senderCard: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
  },
  senderIcon: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  senderCopy: { flex: 1, minWidth: 0 },
  senderName: {
    alignSelf: "stretch",
    fontSize: tvSize(FONT_SIZE.base, 20),
    fontWeight: "800",
  },
  senderMeta: {
    alignSelf: "stretch",
    lineHeight: tvSize(24, 29),
    fontSize: tvSize(FONT_SIZE.sm, 18),
    marginTop: 3,
  },
  fileList: { maxHeight: tvSize(96, 72) },
  fileItem: { fontSize: tvSize(FONT_SIZE.sm, 18), lineHeight: tvSize(20, 26) },
  warningBox: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
  },
  warningText: {
    alignSelf: "stretch",
    lineHeight: tvSize(24, 29),
    fontSize: tvSize(FONT_SIZE.sm, 18),
    fontWeight: "700",
  },
  actions: { gap: SPACING.sm },
  primaryBtn: {
    minHeight: tvSize(48, 54),
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 3,
    borderColor: "transparent",
    flexDirection: "row",
    gap: SPACING.xs,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    textAlign: "center",
    flexShrink: 1,
    lineHeight: tvSize(24, 30),
    fontSize: tvSize(FONT_SIZE.base, 20),
    fontWeight: "900",
  },
  secondaryBtn: {
    minHeight: tvSize(46, 54),
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 2,
    borderRadius: RADIUS.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.xs,
  },
  secondaryBtnText: {
    textAlign: "center",
    flexShrink: 1,
    lineHeight: tvSize(24, 30),
    fontSize: tvSize(FONT_SIZE.sm, 18),
    fontWeight: "800",
  },
});
