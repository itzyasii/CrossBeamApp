import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  ActivityIndicator,
  Platform,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { CrossBeamWordmark } from "@/components/CrossBeamLogo";
import { PairingFrame } from "@/components/PairingFrame";
import { darkColors } from "@/theme/colors";
import { MobileQrScanner } from "./MobileQrScanner";
import { FocusablePressable } from "@/components/FocusablePressable";
import { useTheme } from "@/hooks/useTheme";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { Device } from "@/types/domain";

const QR_LIGHT_SURFACE = darkColors.textPrimary;
const QR_DARK_MODULE = darkColors.background;
const QR_CODE_SIZE = 400;
const QR_QUIET_ZONE = 32;

type PairingProps = {
  onBack: () => void;
  onPaired?: (device: Device) => void;
};

export const QRPairingScreen = (props: PairingProps) =>
  Platform.isTV ? <DevicePairingCode onBack={props.onBack} /> : <MobileQrScanner {...props} />;

export const DevicePairingCode = ({ onBack, footer, receivingStatus, mobile = false }: {
  onBack?: () => void;
  footer?: React.ReactNode;
  receivingStatus?: string;
  mobile?: boolean;
}) => {
  const { colors } = useTheme();
  const [qrData, setQrData] = useState<string | null>(null);
  const [qrGeneration, setQrGeneration] = useState(0);
  const { width, height } = useWindowDimensions();
  const qrSize = Math.min(QR_CODE_SIZE, Math.round(width * (mobile ? 0.7 : 0.4)), Math.round(height * (onBack ? 0.55 : 0.47)));
  const frameSize = qrSize + 20;
  const [pairingError, setPairingError] = useState<string | null>(null);

  const refreshQr = useCallback(() => setQrGeneration((value) => value + 1), []);
  useEffect(() => {
    let mounted = true;
    let renewal: ReturnType<typeof setTimeout> | undefined;
    setQrData(null);
    setPairingError(null);
    void nativeCrossBeam.getPairingPayload().then((payload) => {
      if (!mounted) return;
      if (!payload) throw new Error("No local address");
      setQrData(JSON.stringify(payload));
      renewal = setTimeout(refreshQr, Math.max(1_000, payload.expiresAt - Date.now() - 10_000));
    }).catch(() => {
      if (mounted) setPairingError(mobile ? "Connect this phone to Wi-Fi, then try again." : "Connect this TV to Wi-Fi or Ethernet, then try again.");
    });
    return () => {
      mounted = false;
      clearTimeout(renewal);
    };
  }, [mobile, qrGeneration, refreshQr]);

  const content = (
      <View style={[S.tvLayout, !onBack && S.embedded, mobile && S.mobileLayout]}>
        <View style={S.tvContent}>
          {onBack && <CrossBeamWordmark width={168} />}
          <Text style={[S.tvTitle, { color: colors.textPrimary }]}>
            {mobile ? "Receive files" : onBack ? "Pair with this TV" : "Receive on this TV"}
          </Text>
          <Text style={[S.tvSub, { color: colors.textSecondary }]}>
            {mobile ? "The sender can find this phone in CrossBeam or scan this code." : "Open the scanner in CrossBeam on your phone and aim it at this code."}
          </Text>

          <View style={S.tvStatusRow}>
            <View
              style={[S.statusDot, { backgroundColor: qrData ? colors.success : colors.warning }]}
            />
            <Text style={[S.statusText, { color: colors.textSecondary }]}>
              {qrData ? receivingStatus ?? "Ready to scan" : pairingError ? "Code unavailable" : "Creating code…"}
            </Text>
          </View>
          <Text style={[S.tvSub, { color: colors.textSecondary }]}>
            {pairingError ?? "Use the same local network on both devices."}
          </Text>
          <View style={S.actions}>
            {pairingError && (
              <FocusablePressable hasTVPreferredFocus onPress={refreshQr} style={[S.permissionButton, { borderColor: colors.accent }]}>
                <Text style={{ color: colors.textPrimary }}>Try again</Text>
              </FocusablePressable>
            )}
            {onBack && <FocusablePressable hasTVPreferredFocus={!pairingError} onPress={onBack} style={[S.permissionButton, { borderColor: colors.accent }]}>
              <Text style={{ color: colors.textPrimary }}>Back</Text>
            </FocusablePressable>}
            {footer}
          </View>
        </View>

        <PairingFrame size={frameSize}>
          {qrData ? (
            <QRCode
              value={qrData}
              size={qrSize}
              color={QR_DARK_MODULE}
              backgroundColor={QR_LIGHT_SURFACE}
              quietZone={Math.round(qrSize * QR_QUIET_ZONE / QR_CODE_SIZE)}
              ecl="H"
            />
          ) : pairingError ? null : (
            <ActivityIndicator size="large" color={colors.accent} />
          )}
        </PairingFrame>
      </View>
  );
  if (mobile) {
    return <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={S.mobileScroll}>{content}</ScrollView>;
  }
  return (
    <View style={[onBack && S.container, { backgroundColor: colors.background }]}>
      {content}
    </View>
  );
};

const S = StyleSheet.create({
  container: { flex: 1 },
  permissionButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },

  // TV Styles
  tvLayout: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    gap: 24,
    paddingHorizontal: 32,
    paddingVertical: 16,
  },
  tvContent: { flex: 1, maxWidth: 450, alignItems: "flex-start", gap: 12 },
  embedded: { flex: 0, paddingHorizontal: 12 },
  mobileScroll: { flexGrow: 1, justifyContent: "center" },
  mobileLayout: { flex: 0, flexDirection: "column", paddingHorizontal: 24 },
  tvTitle: { fontSize: 30, fontWeight: "900", letterSpacing: 2 },
  tvSub: { fontSize: 18, lineHeight: 26, opacity: 0.8 },
  tvStatusRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 14, fontWeight: "800", letterSpacing: 2 },
  actions: { flexDirection: "row", gap: 12 },
});
