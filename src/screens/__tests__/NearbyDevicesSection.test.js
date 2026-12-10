import React from "react";
import { Image, Text } from "react-native";
import { act, create } from "react-test-renderer";
import { NearbyDevicesSection } from "../DiscoverScreen";

jest.mock("@/components/CrossBeamActivity", () => ({
  CrossBeamActivity: "Activity",
}));
jest.mock("@/components/GlassCard", () => ({ GlassCard: "DiscoveryCard" }));
jest.mock("@/components/FocusablePressable", () => ({
  FocusablePressable: "DiscoveryButton",
}));
jest.mock("@/hooks/useTheme", () => ({
  useTheme: () => ({ colors: jest.requireActual("@/theme/colors").darkColors }),
}));
jest.mock("react-native-reanimated", () => {
  const { Text, View } = jest.requireActual("react-native");
  const builder = {
    duration: () => builder,
    reduceMotion: () => builder,
    withInitialValues: () => builder,
  };
  return {
    __esModule: true,
    default: { Text, View },
    FadeIn: builder,
    FadeInDown: builder,
    FadeOut: builder,
    LinearTransition: builder,
    ReduceMotion: { System: "system" },
  };
});
jest.mock("lucide-react-native", () => ({
  Bookmark: "BookmarkIcon",
  RefreshCcw: "RefreshIcon",
  Send: "SendIcon",
  Tablet: "TabletIcon",
  Tv: "TvIcon",
  Wifi: "WifiIcon",
  ShieldCheck: "ShieldIcon",
  Smartphone: "PhoneIcon",
}));

describe("Nearby devices actions", () => {
  let screen;

  const render = async (props = {}) => {
    await act(async () => {
      const section = (
        <NearbyDevicesSection
          compact
          devices={[]}
          isRefreshing={false}
          onRefresh={jest.fn()}
          statusMessage="Looking for nearby devices…"
          {...props}
        />
      );
      if (screen) screen.update(section);
      else screen = create(section);
    });
    return screen.root.findAllByType("DiscoveryButton");
  };

  const labels = (buttons) =>
    buttons.map(
      (button) =>
        button.findAllByType(Text)[0]?.props.children ??
        button.props.accessibilityLabel,
    );

  afterEach(async () => {
    if (screen) await act(async () => screen.unmount());
    screen = undefined;
  });

  it("keeps Scan QR accessible alongside Find devices in compact discovery", async () => {
    const onScanQr = jest.fn();
    const buttons = await render({ onScanQr });
    expect(labels(buttons)).toEqual(["Find devices", "Scan QR code"]);
    await act(async () => buttons[1].props.onPress());
    expect(onScanQr).toHaveBeenCalledTimes(1);
  });

  it("keeps the scanner available when nearby access is denied", async () => {
    const buttons = await render({
      discoveryEnabled: true,
      nearbyAccessMissing: true,
      onScanQr: jest.fn(),
    });
    expect(labels(buttons)).toEqual([
      "Allow access",
      "Open device settings",
      "Scan QR code",
    ]);
  });

  it("omits the scanner when it is unavailable", async () => {
    expect(labels(await render())).toEqual(["Find devices"]);
  });

  it("keeps Search again in place through a manual search and empty result", async () => {
    const onRefresh = jest.fn();
    const onScanQr = jest.fn();
    const options = { discoveryEnabled: true, onRefresh, onScanQr };
    const [search] = await render(options);
    expect(labels([search])).toEqual(["Search again"]);
    await act(async () => search.props.onPress());

    const buttons = await render({ ...options, isRefreshing: true });
    expect(labels(buttons)).toEqual(["Searching…", "Scan QR code"]);
    expect(buttons[0].props.accessibilityState).toEqual({ busy: true });
    await act(async () => buttons[0].props.onPress());
    expect(onRefresh).toHaveBeenCalledTimes(1);

    const completed = await render({
      ...options,
      statusMessage: "No devices yet. Check the other device.",
    });
    expect(labels(completed)).toEqual(["Search again", "Scan QR code"]);
    expect(
      screen.root.findAllByProps({
        children: "No devices yet. Check the other device.",
      }).length,
    ).toBeGreaterThan(0);
  });

  it("shows the result count when peers arrive", async () => {
    await render({
      discoveryEnabled: true,
      devices: [
        {
          id: "phone",
          name: "Nearby phone",
          platform: "android",
          isTransferReady: true,
        },
      ],
      statusMessage: "1 found · 1 ready",
    });
    expect(
      screen.root.findAllByProps({ children: "1 found · 1 ready" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.root.findAllByProps({ children: "Nearby phone" }).length,
    ).toBeGreaterThan(0);
  });

  it("shows a nearby profile photo when one is advertised", async () => {
    await render({
      discoveryEnabled: true,
      devices: [
        {
          id: "phone",
          name: "Nearby phone",
          platform: "android",
          profilePhoto: "cGhvdG8=",
        },
      ],
    });

    expect(screen.root.findByType(Image).props.source.uri).toBe(
      "data:image/jpeg;base64,cGhvdG8=",
    );
  });

  it("lets you save a nearby CrossBeam device once", async () => {
    const device = {
      id: "peer-phone",
      deviceKey: "phone",
      name: "Nearby phone",
      platform: "android",
    };
    const onSaveDevice = jest.fn();
    const options = { discoveryEnabled: true, onSaveDevice };
    const buttons = await render({
      ...options,
      devices: [device, { ...device, id: "unidentified-phone" }],
    });
    expect(labels(buttons)).toEqual(["Search again", "Save Nearby phone"]);
    await act(async () => buttons[1].props.onPress());
    expect(onSaveDevice).toHaveBeenCalledWith(device);

    expect(
      labels(
        await render({
          ...options,
          devices: [{ ...device, isTrusted: true }],
        }),
      ),
    ).toEqual(["Search again"]);
  });
});
