import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  ActivityIndicator,
  Platform,
  useWindowDimensions,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { ShieldCheck } from "lucide-react-native";
import { MobileQrScanner } from "./MobileQrScanner";
import { FocusablePressable } from "@/components/FocusablePressable";
import { useTheme } from "@/hooks/useTheme";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { Device } from "@/types/domain";

const QR_LIGHT_SURFACE = "#F2FDFF";
const QR_DARK_MODULE = "#02070A";
const QR_CODE_SIZE = 400;
const QR_QUIET_ZONE = 32;

type PairingProps = {
  onBack: () => void;
  onPaired?: (device: Device) => void;
};

export const QRPairingScreen = (props: PairingProps) =>
  Platform.isTV ? <TvPairingScreen onBack={props.onBack} /> : <MobileQrScanner {...props} />;

const TvPairingScreen = ({ onBack }: Pick<PairingProps, "onBack">) => {
  const { colors } = useTheme();
  const [qrData, setQrData] = useState<string | null>(null);
  const [qrGeneration, setQrGeneration] = useState(0);
  const { width, height } = useWindowDimensions();
  const qrSize = Math.min(QR_CODE_SIZE, Math.round(width * 0.4), Math.round(height * 0.55));
  const frameSize = Math.round(qrSize * 1.26);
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
      if (mounted) setPairingError("Connect this TV to Wi-Fi or Ethernet, then try again.");
    });
    return () => {
      mounted = false;
      clearTimeout(renewal);
    };
  }, [qrGeneration, refreshQr]);

  return (
    <View style={[S.container, S.tvScreen, { backgroundColor: colors.background }]}>
      <View style={S.tvLayout}>
        <View style={S.tvContent}>
          <Text style={[S.tvTitle, { color: colors.textPrimary }]}>
            PAIR WITH THIS TV
          </Text>
          <Text style={[S.tvSub, { color: colors.textSecondary }]}>
            Scan with CrossBeam to connect instantly.
          </Text>

          <View style={S.tvStatusRow}>
            <View
              style={[S.statusDot, { backgroundColor: qrData ? colors.success : colors.warning }]}
            />
            <Text style={[S.statusText, { color: colors.textMuted }]}>
              {qrData ? "Ready to scan" : pairingError ? "Code unavailable" : "Creating code…"}
            </Text>
          </View>
        </View>

        <View style={[S.tvQrWrapper, { width: frameSize, height: frameSize }]}>
          <View style={[S.qrContainer, { backgroundColor: QR_LIGHT_SURFACE }]}>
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
          </View>
        </View>
      </View>

      <View style={S.tvFooter}>
        <ShieldCheck size={20} color={colors.success} />
        <Text style={[S.footerText, { color: colors.textMuted }]}>
          {pairingError ?? "Both devices need to be on the same local network."}
        </Text>
      </View>
      <View style={S.tvFooter}>
        {pairingError && (
          <FocusablePressable hasTVPreferredFocus onPress={refreshQr} style={S.permissionButton}>
            <Text style={{ color: colors.textPrimary }}>Try again</Text>
          </FocusablePressable>
        )}
        <FocusablePressable hasTVPreferredFocus={!pairingError} onPress={onBack} style={S.permissionButton}>
          <Text style={{ color: colors.textPrimary }}>Back</Text>
        </FocusablePressable>
      </View>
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
  tvScreen: { backgroundColor: "#080E12" },
  tvLayout: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    gap: 24,
    paddingHorizontal: 32,
    paddingVertical: 16,
  },
  tvContent: { flex: 1, alignItems: "center", gap: 12 },
  tvTitle: { fontSize: 30, fontWeight: "900", letterSpacing: 2, textAlign: "center" },
  tvSub: { fontSize: 18, lineHeight: 26, opacity: 0.8, textAlign: "center" },
  tvStatusRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 14, fontWeight: "800", letterSpacing: 2 },
  tvQrWrapper: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#02070A",
    borderRadius: 34,
    borderWidth: 1,
    borderColor: "rgba(57, 217, 238, 0.18)",
    shadowOpacity: 0.9,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 0 },
    elevation: 16,
  },
  qrContainer: {
    padding: 14,
    borderRadius: 8,
    zIndex: 1,
    position: "relative",
    borderWidth: 1,
    borderColor: "rgba(112, 232, 244, 0.56)",
  },
  tvFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    justifyContent: "center",
    paddingBottom: 12,
  },
  footerText: { fontSize: 14, fontWeight: "800", letterSpacing: 2 },

});
