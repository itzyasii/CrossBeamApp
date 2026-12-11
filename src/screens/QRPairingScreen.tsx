import { layoutDirection, LTR_LAYOUT } from "@/i18n/rtl";
import { useLanguage } from "@/i18n/useLanguage";
import { Message } from "@/i18n/Message";
import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  StyleSheet,
  AppState,
  View,
  Image,
  Platform,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import * as DeviceInfo from "expo-device";
import Svg, { Rect } from "react-native-svg";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { ArrowLeft, EyeOff } from "lucide-react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { CrossBeamWordmark } from "@/components/CrossBeamLogo";
import { CrossBeamActivity } from "@/components/CrossBeamActivity";
import { PairingFrame } from "@/components/PairingFrame";
import { MobileQrScanner } from "./MobileQrScanner";
import { FocusablePressable } from "@/components/FocusablePressable";
import { useTheme } from "@/hooks/useTheme";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { Device } from "@/types/domain";
import qrCenterBadge from "../../assets/QR/crossbeam-qr-center-badge.png";
import hiddenMark from "../../assets/QR/crossbeam-x-transparent.png";

import { TV_UI, tvQrSize } from "@/theme/tv";

const QR_LIGHT_SURFACE = "#FFFFFF";
const QR_DARK_MODULE = "#071524";
const QR_CODE_SIZE = 400;
const QR_QUIET_ZONE = 32;
// Decorative, deliberately non-QR pattern. Never render a real pairing token
// underneath the hidden state, even on devices without native blur support.
const hiddenTiles = Array.from({ length: 81 }, (_, i) => ({
  x: (i % 9) * 10 + 5,
  y: Math.floor(i / 9) * 10 + 5,
  opacity: [0.025, 0.05, 0.08, 0.12][(i * 17 + Math.floor(i / 9) * 7) % 4],
}));

type PairingProps = {
  onBack: () => void;
  onPaired?: (device: Device) => void;
  fileCount?: number;
};

export const QRPairingScreen = (props: PairingProps) =>
  Platform.isTV ? (
    <DevicePairingCode onBack={props.onBack} />
  ) : (
    <MobileQrScanner {...props} />
  );

export const DevicePairingCode = ({
  onBack,
  footer,
  receivingStatus,
  mobile = false,
  hidden = false,
}: {
  onBack?: () => void;
  footer?: React.ReactNode;
  receivingStatus?: string;
  mobile?: boolean;
  hidden?: boolean;
}) => {
  const { colors, isDark } = useTheme();
  const { t, rtl } = useLanguage();
  const [qrData, setQrData] = useState<string | null>(null);
  const [qrGeneration, setQrGeneration] = useState(0);
  const qrExpiresLocally = useRef(0);
  const { width, height } = useWindowDimensions();
  const qrSize =
    !mobile && Platform.isTV
      ? tvQrSize(width, height, Boolean(onBack))
      : Math.min(
          QR_CODE_SIZE,
          Math.round(width * (mobile ? 0.75 : 0.4)),
          Math.round(height * (onBack ? 0.55 : 0.47)),
        );
  const frameSize = qrSize + 20;
  // The library adds quietZone on both sides of its size prop. Reserve it
  // inside the fixed card instead of clipping the white scanning margin.
  const quietZone = Math.round((qrSize * QR_QUIET_ZONE) / QR_CODE_SIZE);
  const matrixSize = qrSize - quietZone * 2;
  const [pairingError, setPairingError] = useState<string | null>(null);

  const refreshQr = useCallback(
    () => setQrGeneration((value) => value + 1),
    [],
  );
  useEffect(() => {
    let mounted = true;
    let renewal: ReturnType<typeof setTimeout> | undefined;
    setPairingError(null);
    void nativeCrossBeam
      .getPairingPayload()
      .then((payload) => {
        if (!mounted) return;
        if (!payload) throw new Error("No local address");
        const remaining = payload.expiresInMs ?? payload.expiresAt - Date.now();
        if (remaining <= 0) throw new Error("Pairing code expired");
        qrExpiresLocally.current = performance.now() + remaining;
        setQrData(JSON.stringify(payload));
        renewal = setTimeout(refreshQr, Math.max(1_000, remaining - 10_000));
      })
      .catch(() => {
        if (mounted) {
          setQrData(null);
          setPairingError(
            mobile
              ? "Connect this phone to Wi-Fi."
              : "Connect the TV to Wi-Fi or Ethernet.",
          );
        }
      });
    return () => {
      mounted = false;
      clearTimeout(renewal);
    };
  }, [mobile, qrGeneration, refreshQr]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      if (performance.now() >= qrExpiresLocally.current) setQrData(null);
      refreshQr();
    });
    return () => subscription.remove();
  }, [refreshQr]);

  const pairingFrame = (
    <PairingFrame size={frameSize} hidden={hidden}>
      <View
        style={{
          ...LTR_LAYOUT,
          width: qrSize,
          height: qrSize,
          alignItems: "center",
          justifyContent: "center",
          overflow: "visible",
        }}
      >
        {!hidden &&
          (qrData ? (
            <QRCode
              value={qrData}
              size={matrixSize}
              color={QR_DARK_MODULE}
              backgroundColor={QR_LIGHT_SURFACE}
              enableLinearGradient
              linearGradient={["#087DCE", "#13C8E8"]}
              logo={qrCenterBadge}
              logoSize={Math.round(matrixSize * 0.13)}
              logoBackgroundColor={QR_LIGHT_SURFACE}
              logoMargin={Math.max(3, Math.round(matrixSize * 0.012))}
              logoBorderRadius={Math.round(matrixSize * 0.075)}
              quietZone={quietZone}
              ecl="H"
            />
          ) : pairingError ? null : (
            <CrossBeamActivity size={Math.min(qrSize * 0.42, 92)} />
          ))}
        {hidden && (
          <Animated.View
            pointerEvents="none"
            entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}
            style={[
              StyleSheet.absoluteFill,
              S.hiddenSurface,
              { backgroundColor: "#0A1423", borderColor: "#19394F" },
            ]}
          >
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 100 100"
              style={StyleSheet.absoluteFill}
            >
              {hiddenTiles.map((tile, i) => (
                <Rect
                  key={i}
                  x={tile.x}
                  y={tile.y}
                  width={8}
                  height={8}
                  rx={3}
                  fill={colors.accentLight}
                  opacity={tile.opacity}
                />
              ))}
            </Svg>
            <View style={[S.hiddenCenter, { backgroundColor: "#101E30" }]}>
              <Image
                source={hiddenMark}
                resizeMode="contain"
                style={{
                  width: Math.round(qrSize * 0.3),
                  height: Math.round(qrSize * 0.3),
                }}
              />
              <View style={S.hiddenLabel}>
                <EyeOff size={14} color="#B3C9DA" />
                <Message
                  style={[S.hiddenText, { color: "#B3C9DA" }]}
                  message="Code hidden"
                />
              </View>
            </View>
          </Animated.View>
        )}
      </View>
    </PairingFrame>
  );

  if (mobile) {
    return (
      <SafeAreaProvider>
        <SafeAreaView
          style={[
            S.container,
            layoutDirection(rtl),
            { backgroundColor: colors.background },
          ]}
        >
          <View style={[S.mobileHeader, LTR_LAYOUT]}>
            <FocusablePressable
              accessibilityLabel={t("Back")}
              onPress={onBack}
              style={S.mobileBack}
            >
              <ArrowLeft size={24} color={colors.textPrimary} />
            </FocusablePressable>
            <Message
              style={[S.mobileTitle, { color: colors.textPrimary }]}
              message="Receive files"
            />
          </View>
          <ScrollView contentContainerStyle={S.mobileScroll}>
            {!pairingError && <View style={LTR_LAYOUT}>{pairingFrame}</View>}
            <Message
              accessibilityLiveRegion="polite"
              style={[S.mobileHint, { color: colors.textSecondary }]}
              message={
                pairingError ??
                (qrData
                  ? "Ask the sender to scan this code in CrossBeam on the same network."
                  : "Creating pairing code…")
              }
            />
            {pairingError && (
              <FocusablePressable
                onPress={refreshQr}
                style={[S.permissionButton, { borderColor: colors.accent }]}
              >
                <Message
                  style={{ color: colors.textPrimary }}
                  message="Try again"
                />
              </FocusablePressable>
            )}
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  const content = (
    <View
      style={[
        S.tvLayout,
        layoutDirection(rtl),
        !onBack && S.embedded,
        { minHeight: 0 },
      ]}
    >
      <View
        accessibilityRole="summary"
        style={[
          S.tvStatusPill,
          {
            backgroundColor: colors.surface,
            borderColor: isDark
              ? qrData && !hidden
                ? colors.accent
                : colors.borderAccent
              : "transparent",
            borderWidth: isDark ? 1.5 : 0,
            ...(isDark && {
              shadowOpacity: 0,
              elevation: 0,
            }),
          },
        ]}
      >
        <View
          style={[S.tvStatusMark, { backgroundColor: colors.surfaceHover }]}
        >
          <CrossBeamActivity
            size={22}
            mode="waiting"
            active={Boolean(qrData) && !hidden && !pairingError}
          />
        </View>
        <View style={S.tvStatusCopy}>
          <Message
            style={[S.tvStatusEyebrow, { color: colors.accentLight }]}
            message="CROSSBEAM TV"
          />
          <Message
            style={[S.tvStatusLabel, { color: colors.textPrimary }]}
            message={
              hidden
                ? "Show code to receive files"
                : qrData
                  ? (receivingStatus ?? "Ready to receive files")
                  : pairingError
                    ? "Needs attention"
                    : "Getting ready…"
            }
          />
        </View>
      </View>
      <View style={S.tvMainRow}>
        <View style={S.tvContent}>
          {onBack && <CrossBeamWordmark width={168} />}
          <Message
            style={[S.tvTitle, { color: colors.textPrimary }]}
            message={onBack ? "Pair with this TV" : "Send files to this TV"}
          />
          <Message
            style={[S.tvDeviceName, { color: colors.accentLight }]}
            message={
              DeviceInfo.deviceName || DeviceInfo.modelName || "CrossBeam TV"
            }
          />
          <Message
            style={[S.tvSub, { color: colors.textSecondary }]}
            message={
              hidden
                ? "Show the code and scan it with CrossBeam on your phone."
                : "Open CrossBeam on your phone and scan the code."
            }
          />

          {pairingError && (
            <Message
              style={[S.tvErrorText, { color: colors.warning }]}
              message={pairingError}
            />
          )}
          <View style={S.tvPrimaryActions}>
            {pairingError && (
              <FocusablePressable
                hasTVPreferredFocus
                onPress={refreshQr}
                style={[S.tvActionButton, { backgroundColor: colors.accent }]}
              >
                <Message style={S.tvPrimaryActionText} message="Try again" />
              </FocusablePressable>
            )}
            {onBack && (
              <FocusablePressable
                hasTVPreferredFocus={!pairingError}
                onPress={onBack}
                style={[
                  S.tvActionButton,
                  {
                    backgroundColor: colors.surfaceHover,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <Message
                  style={[
                    S.tvSecondaryActionText,
                    { color: colors.textPrimary },
                  ]}
                  message="Back"
                />
              </FocusablePressable>
            )}
          </View>
          <View style={S.tvPrimaryActions}>{footer}</View>
        </View>

        <View
          style={[
            S.tvQrPanel,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderAccent,
            },
          ]}
        >
          <View style={S.tvQrFrameWrap}>{pairingFrame}</View>
          <Message
            style={[S.tvQrCaption, { color: colors.textPrimary }]}
            message={
              hidden
                ? "Pairing code hidden"
                : qrData
                  ? "Scan to connect"
                  : pairingError
                    ? "Code unavailable"
                    : "Preparing your code…"
            }
          />
        </View>
      </View>
    </View>
  );
  return (
    <View
      style={[
        onBack && S.container,
        layoutDirection(rtl),
        { backgroundColor: colors.background },
      ]}
    >
      {content}
    </View>
  );
};

const S = StyleSheet.create({
  container: { flex: 1 },
  hiddenSurface: {
    overflow: "hidden",
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  hiddenCenter: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
    alignItems: "center",
    gap: 8,
  },
  hiddenLabel: { flexDirection: "row", alignItems: "center", gap: 6 },
  hiddenText: { fontSize: 13, fontWeight: "700" },
  permissionButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },

  // TV Styles
  tvLayout: {
    flex: 1,
    flexDirection: "column",
    alignItems: "stretch",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 28,
    paddingTop: 2,
    paddingBottom: 8,
  },
  tvMainRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 24,
  },
  tvContent: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    maxWidth: 300,
    alignItems: "flex-start",
    justifyContent: "center",
    gap: 14,
    paddingVertical: 8,
  },
  embedded: { flex: 0, paddingHorizontal: 18 },
  tvDeviceName: {
    fontSize: TV_UI.body,
    lineHeight: TV_UI.body * 1.15,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  tvStatusPill: {
    alignSelf: "center",
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingLeft: 8,
    paddingRight: 14,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderRadius: 14,
    marginTop: -8,
    marginBottom: 4,
    shadowColor: "#00C8F0",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  tvStatusMark: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
  tvStatusCopy: {
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
  },
  tvStatusEyebrow: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: "900",
    letterSpacing: 1.4,
    textAlign: "center",
  },
  tvStatusLabel: {
    fontSize: TV_UI.label - 2,
    lineHeight: 20,
    fontWeight: "900",
  },
  tvStatusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginLeft: 6,
  },
  tvPrimaryActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 6,
  },
  tvActionButton: {
    minHeight: 54,
    minWidth: 130,
    paddingHorizontal: 22,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  tvPrimaryActionText: {
    color: "#FFFFFF",
    fontSize: TV_UI.label,
    fontWeight: "900",
  },
  tvSecondaryActionText: {
    fontSize: TV_UI.label,
    fontWeight: "800",
  },
  tvErrorText: { fontSize: TV_UI.label, lineHeight: 24, fontWeight: "700" },
  tvQrPanel: {
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderRadius: 28,
  },
  tvQrFrameWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  tvQrCaption: {
    fontSize: TV_UI.label,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
  mobileHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  mobileBack: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
  },
  mobileTitle: { flex: 1, fontSize: 20, lineHeight: 32, fontWeight: "700" },
  mobileScroll: {
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 24,
  },
  mobileHint: {
    maxWidth: 320,
    textAlign: "center",
    fontSize: 15,
    lineHeight: 26,
  },
  tvTitle: {
    fontSize: TV_UI.heading,
    lineHeight: TV_UI.heading * 1.12,
    fontWeight: "900",
    letterSpacing: 0,
  },
  tvSub: { fontSize: TV_UI.body, lineHeight: 27, maxWidth: 360 },
  tvStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: TV_UI.label, fontWeight: "800", letterSpacing: 0 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
});
