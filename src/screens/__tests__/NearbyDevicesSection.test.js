import React from "react";
import { Text } from "react-native";
import { act, create } from "react-test-renderer";
import { NearbyDevicesSection } from "../DiscoverScreen";

jest.mock("@/components/GlassCard", () => ({ GlassCard: "DiscoveryCard" }));
jest.mock("@/components/FocusablePressable", () => ({ FocusablePressable: "DiscoveryButton" }));
jest.mock("@/hooks/useTheme", () => ({
  useTheme: () => ({ colors: jest.requireActual("@/theme/colors").darkColors }),
}));
jest.mock("lucide-react-native", () => ({ Radar: "RadarIcon", ScanLine: "ScanIcon" }));

describe("Nearby devices actions", () => {
  let screen;

  const render = async (props = {}) => {
    await act(async () => {
      screen = create(<NearbyDevicesSection
        compact
        devices={[]}
        isRefreshing={false}
        onRefresh={jest.fn()}
        statusMessage="Looking for nearby devices…"
        {...props}
      />);
    });
    return screen.root.findAllByType("DiscoveryButton");
  };

  const labels = (buttons) => buttons.map((button) => button.findByType(Text).props.children);

  afterEach(async () => {
    if (screen) await act(async () => screen.unmount());
  });

  it("places Scan QR below Find devices in the same card", async () => {
    const onScanQr = jest.fn();
    const buttons = await render({ onScanQr });
    expect(labels(buttons)).toEqual(["Find devices", "Scan QR code"]);
    expect(buttons[0].parent).toBe(buttons[1].parent);
    expect(screen.root.findAllByType("DiscoveryCard")).toHaveLength(1);
    await act(async () => buttons[1].props.onPress());
    expect(onScanQr).toHaveBeenCalledTimes(1);
  });

  it("keeps the scanner available when nearby access is denied", async () => {
    const buttons = await render({ discoveryEnabled: true, nearbyAccessMissing: true, onScanQr: jest.fn() });
    expect(labels(buttons)).toEqual(["Allow nearby access", "Scan QR code", "Open Android settings"]);
  });

  it("omits the scanner when it is unavailable", async () => {
    expect(labels(await render())).toEqual(["Find devices"]);
  });
});
