import {
  layoutDirection,
  LTR_LAYOUT,
  directionalIcon,
  drawerSwipe,
} from "@/i18n/rtl";
import { useLanguage } from "@/i18n/useLanguage";
import { AppLockScreen } from "@/components/AppLockScreen";
import { Message } from "@/i18n/Message";
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Easing,
  AppState,
  Alert,
  useWindowDimensions,
  FlatList,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutRectangle,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { BlurView } from "expo-blur";
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import * as NavigationBar from "expo-navigation-bar";
import * as SystemUI from "expo-system-ui";
import * as Application from "expo-application";
import * as ScreenOrientation from "expo-screen-orientation";
import appConfig from "./app.json";

import { HomeScreen } from "@/screens/HomeScreen";
import { OnboardingScreen } from "@/screens/OnboardingScreen";

const SettingsScreen = React.lazy(() =>
  import("@/screens/SettingsScreen").then((m) => ({
    default: m.SettingsScreen,
  })),
);

const HistoryScreen = React.lazy(() =>
  import("@/screens/HistoryScreen").then((m) => ({ default: m.HistoryScreen })),
);
const DiscoverScreen = React.lazy(() =>
  import("@/screens/DiscoverScreen").then((m) => ({
    default: m.DiscoverScreen,
  })),
);
const DevicesScreen = React.lazy(() =>
  import("@/screens/DevicesScreen").then((m) => ({ default: m.DevicesScreen })),
);
const QRPairingScreen = React.lazy(() =>
  import("@/screens/QRPairingScreen").then((m) => ({
    default: m.QRPairingScreen,
  })),
);
const ReceiveCodeScreen = React.lazy(() =>
  import("@/screens/QRPairingScreen").then(({ DevicePairingCode }) => ({
    default: DevicePairingCode,
  })),
);
import { CrossBeamLogo, CrossBeamWordmark } from "@/components/CrossBeamLogo";
import {
  CrossBeamActivity,
  TransferActivity,
} from "@/components/CrossBeamActivity";
import { useDeviceDiscovery } from "@/hooks/useDeviceDiscovery";
import { useTheme } from "@/hooks/useTheme";
import { useTransferManager } from "@/hooks/useTransferManager";
import { useShareIntent } from "@/hooks/useShareIntent";
import { useAppStore } from "@/store";
import { useBiometrics } from "@/hooks/useBiometrics";
import { usePermissions } from "@/hooks/usePermissions";
import { haptics } from "@/services/haptics";
import {
  Home,
  History as HistoryIcon,
  Settings as SettingsIcon,
  Bug,
  Radar,
  ShieldCheck,
  ChevronRight,
  Info,
  Menu,
  ScanLine,
  FileText,
  X,
  Smartphone,
  Users,
  Sun,
  Moon,
} from "lucide-react-native";
import { SPACING } from "@/theme/colors";
import { easeOut, MOTION, useMotion } from "@/theme/motion";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";

const DRAWER_W = 300;
const TAB_BAR_H = 98;
const HOME_BUTTON_RISE = 25;
const TAB_INDICATOR_BOTTOM = 7;
const TAB_INDICATOR_SIZE = 5;
const DISPLAY_VERSION = (
  Application.nativeApplicationVersion ?? appConfig.expo.version
).replace(/-ci\.\d+$/, "");

import { canSendTo, deviceReadinessLabel } from "@/utils/deviceReadiness";
import { getDefaultDeviceName } from "@/utils/platform";
import { isActiveTransfer } from "@/utils/transferProgress";
import { transferPhaseLabel } from "@/utils/transferCopy";

type Tab =
  "home" | "discover" | "devices" | "history" | "settings" | "report" | "about";
type TabConfig = { id: Tab; icon: any; label: string; desc: string };

const ANDROID_NAVIGATION = Platform.OS === "android";
const NAVIGATION_ITEMS: TabConfig[] = [
  { id: "discover", icon: Radar, label: "FIND", desc: "Nearby devices" },
  {
    id: "devices",
    icon: Users,
    label: ANDROID_NAVIGATION ? "DEVICES" : "SAVED",
    desc: ANDROID_NAVIGATION
      ? "Nearby and saved devices"
      : "Remembered devices",
  },
  { id: "home", icon: Home, label: "HOME", desc: "Send and receive" },
  {
    id: "history",
    icon: HistoryIcon,
    label: "HISTORY",
    desc: "Past transfers",
  },
  {
    id: "settings",
    icon: SettingsIcon,
    label: "SETTINGS",
    desc: "Preferences",
  },
];
const TABS = ANDROID_NAVIGATION
  ? [
      ...NAVIGATION_ITEMS.filter(
        ({ id }) => id !== "discover" && (Platform.isTV || id !== "settings"),
      ),
      ...(Platform.isTV
        ? [
            {
              id: "report" as const,
              icon: Bug,
              label: "Report a bug",
              desc: "Feedback",
            },
            {
              id: "about" as const,
              icon: Info,
              label: "About",
              desc: "About CrossBeam",
            },
          ]
        : []),
    ]
  : NAVIGATION_ITEMS;
const DRAWER_ITEMS = ANDROID_NAVIGATION
  ? NAVIGATION_ITEMS.filter(({ id }) => id !== "discover")
  : NAVIGATION_ITEMS;
const TV_RAIL_ITEMS = ["home", "devices", "history", "settings"].flatMap((id) =>
  DRAWER_ITEMS.filter((item) => item.id === id),
);
const HOME_TAB_INDEX = TABS.findIndex((tab) => tab.id === "home");

const BOTTOM_TABS: Tab[] = ANDROID_NAVIGATION
  ? ["devices", "home", "history"]
  : ["discover", "devices", "home", "history", "settings"];
const ANDROID_TAB_LABELS: Partial<Record<Tab, string>> = {
  devices: "Devices",
  home: "Home",
  history: "History",
};
const DISCOVERY_TAB_INDEX = TABS.findIndex(
  (tab) => tab.id === (ANDROID_NAVIGATION ? "devices" : "discover"),
);
const HISTORY_TAB_INDEX = TABS.findIndex((tab) => tab.id === "history");

import { Modal, BackHandler } from "react-native";
import { FocusablePressable } from "@/components/FocusablePressable";
import { MotionView } from "@/components/MotionView";
import * as KeepAwake from "expo-keep-awake";
import { platformFeatureService } from "@/services/platformFeatureService";
import { Device, SelectedFile } from "@/types/domain";
import { IncomingTransferApprovalModal } from "@/components/IncomingTransferApprovalModal";
import { BugReportModal } from "@/components/BugReportModal";
import {
  LegalDocumentModal,
  type DocumentKind,
} from "@/components/LegalDocumentModal";
import { useIncomingTransferApprovals } from "@/hooks/useIncomingTransferApprovals";
import { configureAlwaysReady } from "@/hooks/useAlwaysReady";
import { nativeCrossBeam } from "@/native/crossbeamNative";
import { PRIVACY_SECTIONS, TERMS_SECTIONS } from "@/constants/legal";
import { friendlyErrorMessage } from "@/utils/userMessage";
import {
  startNearbyDiscovery,
  stopNearbyDiscovery,
} from "@/services/deviceDiscovery";
import { LauncherAction, parseLauncherAction } from "@/utils/launcherActions";

const DISCOVERY_OBSERVATION_MS = 3600;

const DOCUMENT_SECTIONS = {
  about: [
    {
      title: "Local file sharing",
      body: "CrossBeam makes sharing files between Android devices and Android TVs simple. Discover nearby devices, pair them, and transfer files directly over your local network without relying on cloud storage.",
    },
  ],
  privacy: PRIVACY_SECTIONS,
  terms: TERMS_SECTIONS,
};

export default function App({
  launchSplashVisible = false,
}: { launchSplashVisible?: boolean } = {}) {
  const { colors, isDark } = useTheme();
  const { t: tr, count: trCount, rtl } = useLanguage();
  const { reduceMotion } = useMotion();
  const screenLoading = (label: string, fullScreen = false) => (
    <View
      style={[
        S.screenLoading,
        fullScreen && [S.root, { backgroundColor: colors.background }],
      ]}
    >
      <CrossBeamActivity size={fullScreen ? 78 : 40} />
      <Message
        accessibilityLiveRegion="polite"
        style={{ color: colors.textSecondary }}
        message={label}
      />
    </View>
  );
  const { width: windowWidth } = useWindowDimensions();
  const tvRailWidth = Math.min(220, Math.round(windowWidth * 0.24));
  const screenWidth = Platform.isTV ? windowWidth - tvRailWidth : windowWidth;
  const DRAWER_BACKGROUND = colors.background;
  const DRAWER_TEXT_PRIMARY = colors.textPrimary;
  const DRAWER_TEXT_SECONDARY = colors.textSecondary;
  const DRAWER_TEXT_MUTED = colors.textMuted;
  const DRAWER_SURFACE_HOVER = colors.surfaceHover;
  const DRAWER_BORDER = colors.border;
  const DRAWER_BORDER_STRONG = colors.borderStrong;
  const biometricLockEnabled = useAppStore(
    (state) => state.biometricLockEnabled,
  );
  const tvKeepAwake = useAppStore((state) => state.tvKeepAwake);
  const settingsLoaded = useAppStore((state) => state.settingsLoaded);
  const profileSetupComplete = useAppStore(
    (state) => state.profileSetupComplete,
  );
  const setThemePreference = useAppStore((state) => state.setThemePreference);
  const { authenticate, isAuthenticating } = useBiometrics();
  const [sessionUnlocked, setSessionUnlocked] = useState(false);
  const isLocked = !sessionUnlocked;
  const startupAuthAttempted = useRef(false);
  const unlock = useCallback(async () => {
    if (await authenticate()) setSessionUnlocked(true);
  }, [authenticate]);
  const [showQrPairing, setShowQrPairing] = useState(false);
  const [showReceiveCode, setShowReceiveCode] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showBugReport, setShowBugReport] = useState(false);
  const pairingForPicker = useRef(false);
  const [documentModal, setDocumentModal] = useState<{
    kind: DocumentKind;
    visible: boolean;
  }>({ kind: "about", visible: false });
  const closeDocument = useCallback(() => {
    setDocumentModal((current) => ({ ...current, visible: false }));
  }, []);
  const [showDevicePicker, setShowDevicePicker] = useState(false);
  const [pickerFiles, setPickerFiles] = useState<SelectedFile[] | null>(null);
  const closeDevicePicker = useCallback(() => {
    setShowDevicePicker(false);
    setPickerFiles(null);
  }, []);
  const [nearbyAccessMissing, setNearbyAccessMissing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [targetDevice, setTargetDevice] = useState<Device | null>(null);
  const [qrSendTarget, setQrSendTarget] = useState<Device | null>(null);
  const discoveryRequestPending = useRef(false);
  const startupDiscoveryRequested = useRef(false);
  const insets = useSafeAreaInsets();
  const [bottomNavHeight, setBottomNavHeight] = useState(0);
  const bottomNavGap = Math.max(insets.bottom, 10);
  const [tabIndex, setTabIndex] = useState(HOME_TAB_INDEX);
  const [devicesScrollRequest, setDevicesScrollRequest] = useState(0);
  const [historyView, setHistoryView] = useState<{
    filter: "all" | "active";
  } | null>(null);
  const pendingTab = useRef(HOME_TAB_INDEX);
  const [launcherAction, setLauncherAction] = useState<LauncherAction | null>(
    null,
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [discoveryEnabled, setDiscoveryEnabled] = useState(true);
  const [discoveryStartError, setDiscoveryStartError] = useState<string | null>(
    null,
  );
  const exitPromptVisible = useRef(false);
  const pagerRef = useRef<FlatList>(null);
  const positionedPageWidth = useRef(0);
  const pagerX = useRef(
    new Animated.Value(HOME_TAB_INDEX * screenWidth),
  ).current;
  const tvPage = useRef(new Animated.Value(HOME_TAB_INDEX)).current;
  const tvScreenProgress = useRef(new Animated.Value(1)).current;
  const lastTvTab = useRef(HOME_TAB_INDEX);
  const [tabCenters, setTabCenters] = useState<Partial<Record<Tab, number>>>(
    {},
  );

  useEffect(() => {
    if (!settingsLoaded || !profileSetupComplete) return;
    const timer = setTimeout(() => {
      void Promise.all([
        import("@/screens/SettingsScreen"),
        import("@/screens/HistoryScreen"),
        import("@/screens/DiscoverScreen"),
        import("@/screens/DevicesScreen"),
        import("@/screens/QRPairingScreen"),
      ]).catch((error) =>
        console.warn("[Screens] Background screen preload failed:", error),
      );
    }, 1200);
    return () => clearTimeout(timer);
  }, [profileSetupComplete, settingsLoaded]);

  const measureTabCenter = (tab: Tab, { x, width }: LayoutRectangle) => {
    if (width <= 0) return;
    const center = x + width / 2;
    setTabCenters((current) =>
      current[tab] === center ? current : { ...current, [tab]: center },
    );
  };

  const followPager = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { x: pagerX } } }], {
        useNativeDriver: true,
      }),
    [pagerX],
  );

  const movingDot = useMemo(() => {
    if (!ANDROID_NAVIGATION || reduceMotion || screenWidth <= 0) return null;
    const centers = TABS.map(({ id }) => tabCenters[id]);
    const homeCenter = tabCenters.home;
    if (
      homeCenter === undefined ||
      !centers.every((center): center is number => typeof center === "number")
    )
      return null;
    return (Platform.isTV ? tvPage : pagerX).interpolate({
      inputRange: TABS.map((_, index) =>
        Platform.isTV ? index : index * screenWidth,
      ),
      outputRange: centers.map((center) => center - homeCenter),
      extrapolate: "clamp",
    });
  }, [pagerX, reduceMotion, screenWidth, tabCenters, tvPage]);

  const pageTransitionStyles = useMemo(() => {
    if (!ANDROID_NAVIGATION || reduceMotion || screenWidth <= 0) return [];
    if (Platform.isTV) {
      return TABS.map(() => ({
        opacity: tvScreenProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [0.82, 1],
        }),
        transform: [
          {
            translateY: tvScreenProgress.interpolate({
              inputRange: [0, 1],
              outputRange: [6, 0],
            }),
          },
        ],
      }));
    }
    return TABS.map((_, index) => ({
      opacity: pagerX.interpolate({
        inputRange: [
          (index - 1) * screenWidth,
          index * screenWidth,
          (index + 1) * screenWidth,
        ],
        outputRange: [0.88, 1, 0.88],
        extrapolate: "clamp",
      }),
    }));
  }, [pagerX, reduceMotion, screenWidth, tvScreenProgress]);

  useLayoutEffect(() => {
    if (!ANDROID_NAVIGATION || !Platform.isTV) return;
    const changed = lastTvTab.current !== tabIndex;
    lastTvTab.current = tabIndex;
    if (reduceMotion || !changed) {
      tvPage.setValue(tabIndex);
      tvScreenProgress.setValue(1);
      return;
    }

    tvScreenProgress.setValue(0);
    const timing = {
      duration: MOTION.navigate,
      easing: easeOut,
      useNativeDriver: true,
    };
    const transition = Animated.parallel([
      Animated.timing(tvPage, { ...timing, toValue: tabIndex }),
      Animated.timing(tvScreenProgress, { ...timing, toValue: 1 }),
    ]);
    transition.start();
    return () => transition.stop();
  }, [reduceMotion, tabIndex, tvPage, tvScreenProgress]);

  const goToTab = useCallback(
    (idx: number, historyFilter?: "all" | "active") => {
      if (idx < 0 || idx >= TABS.length) return;
      pairingForPicker.current = false;
      setShowQrPairing(false);
      setHistoryView(historyFilter ? { filter: historyFilter } : null);
      pendingTab.current = idx;
      setTabIndex(idx);
      if (!Platform.isTV)
        pagerRef.current?.scrollToIndex({
          index: idx,
          animated: !reduceMotion,
        });
    },
    [reduceMotion],
  );

  const openTransferHistory = useCallback(() => {
    setShowReceiveCode(false);
    goToTab(HISTORY_TAB_INDEX, "all");
  }, [goToTab]);

  const onIncomingTransferStarted = useCallback(() => {
    if (showReceiveCode && !isLocked) openTransferHistory();
  }, [isLocked, openTransferHistory, showReceiveCode]);

  const positionInitialTab = useCallback(() => {
    if (
      Platform.isTV ||
      screenWidth <= 0 ||
      positionedPageWidth.current === screenWidth
    )
      return;
    positionedPageWidth.current = screenWidth;
    const page = pendingTab.current;
    if (ANDROID_NAVIGATION) pagerX.setValue(page * screenWidth);
    pagerRef.current?.scrollToIndex({
      index: page,
      animated: false,
    });
  }, [pagerX, screenWidth]);

  useLayoutEffect(() => {
    positionInitialTab();
  }, [positionInitialTab]);

  const {
    getMissingDiscoveryPermissions,
    requestDiscoveryPermissions,
    requestStartupPermissions,
  } = usePermissions();
  const {
    devices,
    discoveryProblem: discoveryError,
    statusMessage,
    refreshDevices,
    reportDiscoveryProblem,
  } = useDeviceDiscovery(discoveryEnabled);
  const { activeApproval, hasPendingApproval, handleApprovalAction } =
    useIncomingTransferApprovals(devices);
  const { sharedFiles, setSharedFiles, shareError } = useShareIntent();
  const {
    transfers,
    transferError,
    transferStatus,
    isSending,
    selectedFiles,
    pickFiles,
    clearSelectedFiles,
    startTransfer,
    addSelectedFiles,
    retryTransfer,
    cancelTransfer,
    activeTransferExists,
    clearHistory,
    hasMoreHistory,
    loadingHistoryPage,
    loadMoreHistory,
  } = useTransferManager(
    devices,
    !Platform.isTV || tabIndex === HISTORY_TAB_INDEX,
    onIncomingTransferStarted,
  );
  const activeJobs = ANDROID_NAVIGATION
    ? transfers.filter((job) => isActiveTransfer(job.status))
    : [];
  const activeJob = activeJobs[0];

  useEffect(() => {
    if (Platform.OS !== "android") return;
    let mounted = true;
    let receivedLiveLink = false;
    const open = (url: string) => {
      const action = parseLauncherAction(url);
      if (action) setLauncherAction(action);
    };
    const subscriber = Linking.addEventListener("url", ({ url }) => {
      receivedLiveLink = true;
      open(url);
    });
    void Linking.getInitialURL()
      .then((url) => {
        if (mounted && !receivedLiveLink && url) open(url);
      })
      .catch(() => {});
    return () => {
      mounted = false;
      subscriber.remove();
    };
  }, []);

  useEffect(() => {
    if (!Platform.isTV) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    const lock = (attempt = 0) => {
      if (disposed || AppState.currentState !== "active") return;
      void ScreenOrientation.lockAsync(
        ScreenOrientation.OrientationLock.LANDSCAPE,
      ).catch((error) => {
        if (disposed) return;
        if (
          /activity is no longer available/i.test(String(error)) &&
          attempt < 3
        ) {
          timer = setTimeout(() => lock(attempt + 1), 350);
        } else
          console.warn("[App] Unable to lock Android TV orientation:", error);
      });
    };
    const subscription = AppState.addEventListener("change", (state) => {
      clearTimeout(timer);
      if (state === "active") lock();
    });
    lock();
    return () => {
      disposed = true;
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  // Handle Back Button for TV and Android
  useEffect(() => {
    const backAction = () => {
      if (documentModal.visible) {
        closeDocument();
        return true;
      }
      if (showQrPairing) {
        setShowQrPairing(false);
        return true;
      }
      if (showDevicePicker) {
        closeDevicePicker();
        return true;
      }
      if (activeApproval) {
        void handleApprovalAction(activeApproval.id, "rejected");
        return true;
      }
      if (drawerOpen) {
        closeDrawer();
        return true;
      }
      if (ANDROID_NAVIGATION && tabIndex !== HOME_TAB_INDEX) {
        goToTab(HOME_TAB_INDEX);
        return true;
      }
      if (Platform.isTV) return false;
      if (Platform.OS !== "android" || exitPromptVisible.current) return true;

      exitPromptVisible.current = true;
      Alert.alert(
        "Exit CrossBeam?",
        "Are you sure you want to close the app?",
        [
          {
            text: "Cancel",
            style: "cancel",
            onPress: () => {
              exitPromptVisible.current = false;
            },
          },
          {
            text: "Exit",
            style: "destructive",
            onPress: () => {
              exitPromptVisible.current = false;
              BackHandler.exitApp();
            },
          },
        ],
        {
          cancelable: true,
          onDismiss: () => {
            exitPromptVisible.current = false;
          },
        },
      );
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      backAction,
    );

    return () => backHandler.remove();
  }, [
    drawerOpen,
    showDevicePicker,
    showQrPairing,
    documentModal.visible,
    closeDocument,
    closeDevicePicker,
    activeApproval,
    goToTab,
    handleApprovalAction,
    tabIndex,
  ]);

  useEffect(() => {
    if (!Platform.isTV || !tvKeepAwake || !settingsLoaded || isLocked) return;
    const tag = "crossbeam-tv-receiving";
    void KeepAwake.activateKeepAwakeAsync(tag).catch(() => {});
    return () => {
      void KeepAwake.deactivateKeepAwake(tag);
    };
  }, [tvKeepAwake, settingsLoaded, isLocked]);

  useEffect(() => {
    if (!activeTransferExists) return;
    const tag = "crossbeam-active-transfer";
    void KeepAwake.activateKeepAwakeAsync(tag).catch(() => {});
    return () => {
      void KeepAwake.deactivateKeepAwake(tag);
    };
  }, [activeTransferExists]);

  useEffect(() => {
    // Do not change system bars while the OS authentication dialog owns focus.
    if (launchSplashVisible || isLocked) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const apply = async (attempt = 0) => {
      if (
        disposed ||
        (Platform.OS === "android" && AppState.currentState !== "active")
      )
        return;
      const results = await Promise.allSettled([
        ...(Platform.OS === "android"
          ? [NavigationBar.setVisibilityAsync("hidden")]
          : []),
        SystemUI.setBackgroundColorAsync(colors.background),
      ]);
      if (disposed) return;
      const errors = results.flatMap((result) =>
        result.status === "rejected" ? [result.reason] : [],
      );
      const unavailable = errors.some((error) =>
        /activity is no longer available/i.test(String(error)),
      );
      if (unavailable && attempt < 3 && AppState.currentState === "active") {
        timer = setTimeout(() => void apply(attempt + 1), 350);
      }
      errors
        .filter(
          (error) =>
            !/activity is no longer available/i.test(String(error)) ||
            attempt >= 3,
        )
        .forEach((error) =>
          console.warn("[App] System UI update failed:", error),
        );
    };
    const subscription = AppState.addEventListener("change", (state) => {
      clearTimeout(timer);
      if (state === "active") void apply();
    });
    void apply();
    return () => {
      disposed = true;
      clearTimeout(timer);
      subscription.remove();
    };
  }, [colors.background, launchSplashVisible, isLocked]);

  useEffect(() => {
    if (!settingsLoaded || sessionUnlocked) return;
    if (!biometricLockEnabled) {
      setSessionUnlocked(true);
      return;
    }
    // The root animated splash must finish before presenting native credentials.
    // Wait for foreground focus, then attempt exactly once per launch.
    if (launchSplashVisible || startupAuthAttempted.current) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    const schedule = () => {
      clearTimeout(timer);
      if (
        disposed ||
        startupAuthAttempted.current ||
        AppState.currentState !== "active"
      )
        return;
      timer = setTimeout(() => {
        if (
          disposed ||
          startupAuthAttempted.current ||
          AppState.currentState !== "active"
        )
          return;
        startupAuthAttempted.current = true;
        void unlock();
      }, 350);
    };
    const subscription = AppState.addEventListener("change", schedule);
    schedule();
    return () => {
      disposed = true;
      clearTimeout(timer);
      subscription.remove();
    };
  }, [
    settingsLoaded,
    sessionUnlocked,
    biometricLockEnabled,
    launchSplashVisible,
    unlock,
  ]);

  const searchNearby = useCallback(
    async (requestAccess: boolean) => {
      if (discoveryRequestPending.current) return;
      discoveryRequestPending.current = true;
      setIsRefreshing(true);
      setDiscoveryEnabled(true);
      setDiscoveryStartError(null);
      try {
        if (!Platform.isTV && (requestAccess || ANDROID_NAVIGATION)) {
          // Permission checks must not prevent LAN discovery on devices without BLE access.
          const missing = await getMissingDiscoveryPermissions().catch(
            (error) => {
              console.warn("[Discovery] Permission check failed", error);
              return ["Nearby access"];
            },
          );
          const granted =
            missing.length === 0 ||
            (requestAccess && (await requestDiscoveryPermissions()));
          if (ANDROID_NAVIGATION) setNearbyAccessMissing(!granted);
        }
        await startNearbyDiscovery();
        // Keep listening for asynchronous NSD/BLE/Wi-Fi Direct results for
        // two full CrossBeam activity cycles, rather than flashing the button.
        await refreshDevices();
        await new Promise<void>((resolve) =>
          setTimeout(resolve, DISCOVERY_OBSERVATION_MS),
        );
        await refreshDevices();
      } catch (error) {
        console.warn("[Discovery] Native startup failed", error);
        setDiscoveryEnabled(false);
        setDiscoveryStartError(friendlyErrorMessage(error, "discovery"));
        await stopNearbyDiscovery().catch(() => {});
        reportDiscoveryProblem(error);
        // Discovery errors belong to the Devices screen, not the Home transfer banner.
      } finally {
        discoveryRequestPending.current = false;
        setIsRefreshing(false);
      }
    },
    [
      getMissingDiscoveryPermissions,
      refreshDevices,
      reportDiscoveryProblem,

      requestDiscoveryPermissions,
    ],
  );

  useEffect(() => {
    if (!Platform.isTV || !settingsLoaded || !profileSetupComplete || isLocked)
      return;
    void nativeCrossBeam
      .getAlwaysReady()
      .then((status) => {
        if (status.enabled && !status.running)
          return configureAlwaysReady(true, false);
      })
      .catch((error) => console.warn("[AlwaysReady] Restore failed", error));
  }, [settingsLoaded, profileSetupComplete, isLocked]);

  const handleStartDiscovery = useCallback(
    () => searchNearby(true),
    [searchNearby],
  );

  const discoveryToggleLocked =
    isRefreshing ||
    isSending ||
    activeTransferExists ||
    Boolean(activeApproval);
  const handleToggleDiscovery = useCallback(async () => {
    if (
      discoveryRequestPending.current ||
      isSending ||
      activeTransferExists ||
      activeApproval
    )
      return;
    if (!discoveryEnabled) {
      await searchNearby(true);
      return;
    }
    discoveryRequestPending.current = true;
    setIsRefreshing(true);
    try {
      await stopNearbyDiscovery();
      setDiscoveryStartError(null);
      setDiscoveryEnabled(false);
    } catch (error) {
      console.warn("[Discovery] Native shutdown failed", error);
      setDiscoveryStartError("Could not stop discovery. Try again.");
      reportDiscoveryProblem(error);
    } finally {
      discoveryRequestPending.current = false;
      setIsRefreshing(false);
    }
  }, [
    discoveryEnabled,
    isSending,
    activeTransferExists,
    activeApproval,
    searchNearby,
    reportDiscoveryProblem,
  ]);

  useEffect(() => {
    if (
      !settingsLoaded ||
      isLocked ||
      !profileSetupComplete ||
      startupDiscoveryRequested.current
    )
      return;
    startupDiscoveryRequested.current = true;
    void (async () => {
      try {
        await requestStartupPermissions();
      } catch (error) {
        console.warn("[Permissions] Startup check failed", error);
      }
      await searchNearby(false);
    })();
  }, [
    settingsLoaded,
    isLocked,
    profileSetupComplete,
    requestStartupPermissions,
    searchNearby,
  ]);

  const openReceive = useCallback(() => {
    setShowReceiveCode(true);
    void handleStartDiscovery();
  }, [handleStartDiscovery]);

  const openDevicePicker = useCallback(
    (files?: SelectedFile[]) => {
      setPickerFiles(files ?? null);
      setShowDevicePicker(true);
      void handleStartDiscovery();
    },
    [handleStartDiscovery],
  );

  const pickFilesForSend = useCallback(async () => {
    const picked = await pickFiles();
    if (picked && ANDROID_NAVIGATION) openDevicePicker();
  }, [openDevicePicker, pickFiles]);

  useEffect(() => {
    if (!launcherAction || isLocked || !profileSetupComplete) return;
    setLauncherAction(null);
    if (launcherAction === "scan") {
      if (!Platform.isTV) setShowQrPairing(true);
      return;
    }
    if (
      launcherAction === "history" ||
      (launcherAction === "send" && Platform.isTV)
    ) {
      goToTab(HISTORY_TAB_INDEX);
      return;
    }
    goToTab(HOME_TAB_INDEX);
    if (launcherAction === "receive") {
      if (!Platform.isTV) openReceive();
      else void handleStartDiscovery();
    } else {
      void pickFilesForSend();
    }
  }, [
    goToTab,
    handleStartDiscovery,
    isLocked,
    launcherAction,
    profileSetupComplete,
    openReceive,
    pickFilesForSend,
  ]);

  const drawerProgress = useRef(new Animated.Value(0)).current;
  const drawerRequestedOpen = useRef(false);
  const drawerX = useMemo(
    () =>
      drawerProgress.interpolate({
        inputRange: [0, 1],
        outputRange: [-DRAWER_W, 0],
      }),
    [drawerProgress],
  );

  const drawerFrame = useRef<number | null>(null);
  const drawerAnimationId = useRef(0);
  const drawerAfterClose = useRef<(() => void) | null>(null);

  const finishDrawerClose = () => {
    setDrawerOpen(false);
    const action = drawerAfterClose.current;
    drawerAfterClose.current = null;
    action?.();
  };

  const moveDrawer = (open: boolean) => {
    if (drawerRequestedOpen.current === open) return;
    drawerRequestedOpen.current = open;
    const animationId = ++drawerAnimationId.current;
    if (drawerFrame.current !== null) {
      cancelAnimationFrame(drawerFrame.current);
      drawerFrame.current = null;
    }
    drawerProgress.stopAnimation();
    if (open) drawerAfterClose.current = null;
    if (reduceMotion) {
      drawerProgress.setValue(open ? 1 : 0);
      if (open) setDrawerOpen(true);
      else finishDrawerClose();
      return;
    }
    if (open) setDrawerOpen(true);
    // Start after the drawer and backdrop have been mounted.
    drawerFrame.current = requestAnimationFrame(() => {
      drawerFrame.current = null;
      if (animationId !== drawerAnimationId.current) return;
      Animated.timing(drawerProgress, {
        toValue: open ? 1 : 0,
        duration: open ? 340 : 280,
        easing: open
          ? Easing.bezier(0.16, 1, 0.3, 1)
          : Easing.bezier(0.4, 0, 0.6, 1),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (
          finished &&
          animationId === drawerAnimationId.current &&
          !drawerRequestedOpen.current
        ) {
          finishDrawerClose();
        }
      });
    });
  };

  useEffect(() => {
    if (!reduceMotion) return;
    ++drawerAnimationId.current;
    if (drawerFrame.current !== null) {
      cancelAnimationFrame(drawerFrame.current);
      drawerFrame.current = null;
    }
    drawerProgress.stopAnimation();
    const open = drawerRequestedOpen.current;
    drawerProgress.setValue(open ? 1 : 0);
    setDrawerOpen(open);
    if (!open) {
      const action = drawerAfterClose.current;
      drawerAfterClose.current = null;
      action?.();
    }
  }, [drawerProgress, reduceMotion]);

  useEffect(
    () => () => {
      ++drawerAnimationId.current;
      if (drawerFrame.current !== null)
        cancelAnimationFrame(drawerFrame.current);
      drawerProgress.stopAnimation();
      drawerAfterClose.current = null;
    },
    [drawerProgress],
  );

  const openDrawer = () => {
    if (drawerRequestedOpen.current) return;
    void haptics.menu();
    moveDrawer(true);
  };
  const closeDrawer = () => moveDrawer(false);
  const closeDrawerThen = (action: () => void) => {
    if (!drawerRequestedOpen.current) return;
    drawerAfterClose.current = action;
    closeDrawer();
  };

  useEffect(() => {
    if (sharedFiles.length > 0) {
      addSelectedFiles(sharedFiles);
      setSharedFiles([]);
      goToTab(HOME_TAB_INDEX);
    }
  }, [sharedFiles, addSelectedFiles, setSharedFiles, goToTab]);

  const openNearbyDevices = () => {
    if (ANDROID_NAVIGATION) setDevicesScrollRequest((request) => request + 1);
    goToTab(DISCOVERY_TAB_INDEX);
  };

  const handleScanPress = () => {
    void haptics.medium();
    pairingForPicker.current = false;
    setShowQrPairing(true);
  };

  const cancelPairing = () => {
    setShowQrPairing(false);
    if (pairingForPicker.current) {
      pairingForPicker.current = false;
      setShowDevicePicker(true);
    }
  };

  const sendToDevice = useCallback(
    async (device: Device, files?: SelectedFile[], onQueued?: () => void) => {
      setTargetDevice(device);
      closeDevicePicker();
      if (!onQueued) {
        if (ANDROID_NAVIGATION) goToTab(HOME_TAB_INDEX);
        await startTransfer(device, files);
        return;
      }
      let queued = false;
      await startTransfer(device, files, () => {
        queued = true;
        onQueued();
      });
      if (ANDROID_NAVIGATION && !queued) goToTab(HOME_TAB_INDEX);
    },
    [closeDevicePicker, goToTab, startTransfer],
  );

  const confirmQrDevice = (device: Device) => {
    pairingForPicker.current = false;
    setShowQrPairing(false);
    setQrSendTarget(device);
  };

  useEffect(() => {
    if (!qrSendTarget || showQrPairing || activeApproval) return;
    setQrSendTarget(null);
    void (async () => {
      const draft = pickerFiles ?? selectedFiles;
      const files = draft.length ? draft : await pickFiles();
      if (files?.length)
        await sendToDevice(qrSendTarget, files, openTransferHistory);
    })();
  }, [
    activeApproval,
    openTransferHistory,
    pickFiles,
    pickerFiles,
    qrSendTarget,
    selectedFiles,
    sendToDevice,
    showQrPairing,
  ]);

  const handleStartTransferRequest = useCallback(
    (deviceId?: string) => {
      const device = deviceId
        ? devices.find((item) => item.id === deviceId)
        : undefined;
      if (deviceId) {
        // A device-row Send action already chose the recipient. Never reopen
        // the generic picker or silently switch to a different recipient.
        if (!device || !canSendTo(device)) {
          Alert.alert(
            "Device unavailable",
            "Open CrossBeam on the selected device and try again.",
          );
          return;
        }
        if (selectedFiles.length) {
          void sendToDevice(device, selectedFiles, openTransferHistory);
        } else if (!Platform.isTV) {
          void (async () => {
            const files = await pickFiles();
            if (!files?.length) return;
            await sendToDevice(device, files, openTransferHistory);
          })();
        }
        return;
      }
      if (!selectedFiles.length) {
        goToTab(HOME_TAB_INDEX);
        if (!Platform.isTV) void pickFilesForSend();
        return;
      }
      if (ANDROID_NAVIGATION) {
        openDevicePicker();
        return;
      }
      const available = devices.filter(canSendTo);
      if (available.length > 1) setShowDevicePicker(true);
      else if (available.length === 1) void sendToDevice(available[0]);
      else {
        void searchNearby(false);
        goToTab(DISCOVERY_TAB_INDEX);
      }
    },
    [
      devices,
      goToTab,
      openDevicePicker,
      openTransferHistory,
      pickFiles,
      pickFilesForSend,
      searchNearby,
      selectedFiles,
      sendToDevice,
    ],
  );

  const selectReceivedFiles = useCallback(
    (files: SelectedFile[]) => {
      if (ANDROID_NAVIGATION && !Platform.isTV) {
        openDevicePicker(files);
        return;
      }
      addSelectedFiles(files);
      if (!discoveryEnabled) void searchNearby(false);
      goToTab(HOME_TAB_INDEX);
    },
    [
      openDevicePicker,
      addSelectedFiles,
      discoveryEnabled,
      searchNearby,
      goToTab,
    ],
  );

  const handleCreateClipboardBeam = useCallback(
    async (text: string) => {
      const file = await platformFeatureService.createClipboardBeamFile(text);
      if (file) addSelectedFiles([file]);
    },
    [addSelectedFiles],
  );

  const handleSaveCollection = useCallback(async () => {
    await platformFeatureService.saveCollection(
      `Batch ${new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })}`,
      selectedFiles,
    );
  }, [selectedFiles]);

  const openScanner = useCallback(() => setShowQrPairing(true), []);
  const goToScreen = useCallback(
    (id: string) =>
      goToTab(
        id === "discover"
          ? DISCOVERY_TAB_INDEX
          : TABS.findIndex((tab) => tab.id === id),
      ),
    [goToTab],
  );
  const nearbyProps = useMemo(
    () =>
      ANDROID_NAVIGATION
        ? {
            devices,
            isRefreshing,
            discoveryEnabled,
            statusMessage,
            discoveryError: discoveryStartError ?? discoveryError,
            onRefresh: handleStartDiscovery,
            nearbyAccessMissing,
            onSelectDevice:
              Platform.isTV && !selectedFiles.length
                ? undefined
                : handleStartTransferRequest,
          }
        : undefined,
    [
      devices,
      isRefreshing,
      discoveryEnabled,
      statusMessage,
      discoveryStartError,
      discoveryError,
      handleStartDiscovery,
      nearbyAccessMissing,
      selectedFiles.length,
      handleStartTransferRequest,
    ],
  );

  const pickerDevices = showDevicePicker ? devices.filter(canSendTo) : [];
  if (ANDROID_NAVIGATION && targetDevice) {
    pickerDevices.sort(
      (left, right) =>
        Number(right.id === targetDevice.id) -
        Number(left.id === targetDevice.id),
    );
  }

  // Main app swipe gesture (new API)
  const mainSwipeGesture = Gesture.Pan()
    // History owns vertical scrolling and pull-to-refresh. Keep the global
    // pan out of its responder chain unless the drawer is actually open.
    .enabled(
      !Platform.isTV &&
        !showQrPairing &&
        (tabIndex !== HISTORY_TAB_INDEX || drawerOpen),
    )
    .runOnJS(true)
    .onEnd((event) => {
      if (isLocked) return;
      const { translationX, translationY, velocityX, velocityY, x, y } = event;

      // Only process gestures that are clearly intentional swipes
      const isHorizontal = Math.abs(translationX) > Math.abs(translationY);

      // Horizontal Swipe for Drawer (only from left edge or when drawer is open)
      if (isHorizontal && Math.abs(velocityX) > 300) {
        const action = drawerSwipe(
          false,
          translationX,
          x - translationX,
          windowWidth,
          drawerOpen,
        );
        if (action === "open") openDrawer();
        else if (action === "close") closeDrawer();
      }
      // Vertical Swipe for QR Scanner (only from top edge when scanner is closed)
      else if (!isHorizontal && Math.abs(velocityY) > 400) {
        // Open scanner only if swiping down from top edge (y < 60)
        if (translationY > 120 && y < 60 && !showQrPairing) {
          setShowQrPairing(true);
          void haptics.medium();
        }
      }
    })
    .minDistance(30)
    .activeOffsetX([-50, 50])
    .activeOffsetY([-60, 60]);

  if (!settingsLoaded) return screenLoading("Opening CrossBeam…", true);

  if (isLocked) {
    if (!biometricLockEnabled) return screenLoading("Opening CrossBeam…", true);

    return (
      <AppLockScreen
        busy={isAuthenticating}
        onUnlock={() => {
          startupAuthAttempted.current = true;
          void unlock();
        }}
      />
    );
  }

  if (!profileSetupComplete) return <OnboardingScreen />;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <GestureDetector gesture={mainSwipeGesture}>
        <View
          style={[S.root, LTR_LAYOUT, { backgroundColor: colors.background }]}
        >
          {!launchSplashVisible && (
            <StatusBar style={isDark ? "light" : "dark"} translucent />
          )}

          {/* Top Handle for vertical swipe down */}
          <View style={S.gestureOverlay} pointerEvents="none" />

          {drawerOpen && (
            <Animated.View style={[S.overlay, { opacity: drawerProgress }]}>
              <FocusablePressable
                style={StyleSheet.absoluteFill}
                accessibilityLabel={tr("Close menu")}
                onPress={closeDrawer}
              >
                {null}
              </FocusablePressable>
            </Animated.View>
          )}

          {/* ── Header ── */}
          {!Platform.isTV && (
            <View style={[S.header, { paddingTop: insets.top + 10 }]}>
              <FocusablePressable
                accessibilityLabel={tr("Open menu")}
                onPress={openDrawer}
                hitSlop={6}
                style={S.menuIcon}
              >
                <Menu size={22} color={colors.textPrimary} strokeWidth={2} />
              </FocusablePressable>
              <View style={S.headerCenter}>
                <CrossBeamLogo size={24} animate={false} />
                <Text style={[S.headerTitle, { color: colors.textPrimary }]}>
                  CROSSBEAM
                </Text>
              </View>
              <FocusablePressable
                accessibilityLabel={tr("Scan QR code")}
                onPress={handleScanPress}
                style={[
                  S.headerIcon,
                  {
                    backgroundColor: colors.surfaceHover,
                    borderColor: colors.borderStrong,
                  },
                  Platform.isTV && { display: "none" },
                ]}
              >
                <ScanLine
                  size={22}
                  color={colors.textPrimary}
                  strokeWidth={1.8}
                />
              </FocusablePressable>
            </View>
          )}

          {showQrPairing &&
            !isLocked &&
            !activeApproval &&
            !showDevicePicker && (
              <Modal
                visible
                animationType={reduceMotion ? "none" : "fade"}
                statusBarTranslucent={!Platform.isTV}
                navigationBarTranslucent={!Platform.isTV}
                onRequestClose={cancelPairing}
              >
                <React.Suspense
                  fallback={screenLoading("Opening scanner…", true)}
                >
                  <QRPairingScreen
                    onBack={cancelPairing}
                    onPaired={confirmQrDevice}
                    fileCount={(pickerFiles ?? selectedFiles).length}
                  />
                </React.Suspense>
              </Modal>
            )}
          {showReceiveCode &&
            !isLocked &&
            !activeApproval &&
            !showQrPairing &&
            !showDevicePicker && (
              <Modal
                visible
                animationType={reduceMotion ? "none" : "fade"}
                statusBarTranslucent
                navigationBarTranslucent
                onRequestClose={() => setShowReceiveCode(false)}
              >
                <React.Suspense
                  fallback={screenLoading("Opening receive screen…", true)}
                >
                  <ReceiveCodeScreen
                    onBack={() => setShowReceiveCode(false)}
                    mobile
                  />
                </React.Suspense>
              </Modal>
            )}
          {!Platform.isTV &&
            showSettings &&
            !isLocked &&
            !activeApproval &&
            !showQrPairing &&
            !showReceiveCode &&
            !showDevicePicker && (
              <Modal
                visible
                animationType={reduceMotion ? "none" : "fade"}
                statusBarTranslucent={!Platform.isTV}
                navigationBarTranslucent={!Platform.isTV}
                onRequestClose={() => setShowSettings(false)}
              >
                <SafeAreaProvider>
                  <SafeAreaView
                    style={[
                      S.pageContent,
                      { backgroundColor: colors.background },
                    ]}
                  >
                    <FocusablePressable
                      accessibilityLabel={tr("Close settings")}
                      hasTVPreferredFocus={Platform.isTV}
                      onPress={() => setShowSettings(false)}
                      style={[S.modalClose, { alignSelf: "flex-end" }]}
                    >
                      <X size={24} color={colors.textPrimary} />
                    </FocusablePressable>
                    <React.Suspense
                      fallback={screenLoading("Loading settings…")}
                    >
                      <SettingsScreen onClearHistory={clearHistory} />
                    </React.Suspense>
                  </SafeAreaView>
                </SafeAreaProvider>
              </Modal>
            )}

          <View
            style={{ flex: 1, flexDirection: Platform.isTV ? "row" : "column" }}
          >
            {Platform.isTV && (
              <View
                style={[
                  S.tvRail,
                  {
                    width: tvRailWidth,
                    backgroundColor: colors.backgroundElevated,
                    borderEndColor: colors.border,
                    paddingTop: insets.top + 16,
                    paddingBottom: insets.bottom + 12,
                  },
                ]}
              >
                <CrossBeamWordmark width={Math.min(170, tvRailWidth - 28)} />
                {TV_RAIL_ITEMS.map((item) => {
                  const index = TABS.findIndex((tab) => tab.id === item.id);
                  const active = index === tabIndex;
                  const Icon = item.icon;
                  return (
                    <FocusablePressable
                      key={item.id}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={tr(item.label)}
                      onPress={() => {
                        if (index >= 0) goToTab(index);
                      }}
                      style={[
                        S.tvRailItem,
                        {
                          backgroundColor: active
                            ? colors.accentHighlight
                            : "transparent",
                          borderColor: "transparent",
                        },
                      ]}
                      focusedStyle={{
                        borderColor: colors.accentLight,
                        backgroundColor: colors.surfaceHover,
                      }}
                    >
                      <Icon
                        size={23}
                        color={
                          active ? colors.accentLight : colors.textSecondary
                        }
                      />
                      <Message
                        style={{
                          flex: 1,
                          fontSize: 18,
                          fontWeight: active ? "800" : "600",
                          color: colors.textPrimary,
                        }}
                        message={item.label}
                      />
                    </FocusablePressable>
                  );
                })}
                <View
                  style={{
                    height: 1,
                    backgroundColor: colors.border,
                    marginVertical: 4,
                  }}
                />
                <FocusablePressable
                  accessibilityRole="tab"
                  accessibilityState={{
                    selected: TABS[tabIndex]?.id === "report",
                  }}
                  onPress={() =>
                    goToTab(TABS.findIndex((tab) => tab.id === "report"))
                  }
                  style={[
                    S.tvRailItem,
                    TABS[tabIndex]?.id === "report" && {
                      backgroundColor: colors.accentHighlight,
                    },
                  ]}
                >
                  <Bug size={23} color={colors.textSecondary} />
                  <Message
                    style={{ flex: 1, color: colors.textPrimary, fontSize: 18 }}
                    message="Report a bug"
                  />
                </FocusablePressable>
                <FocusablePressable
                  accessibilityLabel={tr("About CrossBeam")}
                  accessibilityRole="tab"
                  accessibilityState={{
                    selected: TABS[tabIndex]?.id === "about",
                  }}
                  onPress={() =>
                    goToTab(TABS.findIndex((tab) => tab.id === "about"))
                  }
                  style={[
                    S.tvRailItem,
                    TABS[tabIndex]?.id === "about" && {
                      backgroundColor: colors.accentHighlight,
                    },
                  ]}
                >
                  <Info size={23} color={colors.textSecondary} />
                  <Message
                    style={{ flex: 1, color: colors.textPrimary, fontSize: 18 }}
                    message="About"
                  />
                </FocusablePressable>
                {activeJob && tabIndex !== HISTORY_TAB_INDEX && (
                  <FocusablePressable
                    onPress={() => goToTab(HISTORY_TAB_INDEX, "active")}
                    style={S.tvRailItem}
                  >
                    <TransferActivity job={activeJob} size={22} />
                    <Text
                      style={{
                        flex: 1,
                        color: colors.textPrimary,
                        fontSize: 16,
                      }}
                    >
                      {tr("Active transfer")}
                    </Text>
                  </FocusablePressable>
                )}
                <View style={{ flex: 1 }} />
                <Text style={{ color: colors.textMuted, fontSize: 13 }}>
                  {tr("Version {version}", { version: DISPLAY_VERSION })}
                </Text>
              </View>
            )}
            <Animated.FlatList
              style={[{ flex: 1 }, LTR_LAYOUT]}
              ref={pagerRef}
              data={
                Platform.isTV ? [TABS[tabIndex] ?? TABS[HOME_TAB_INDEX]] : TABS
              }
              keyExtractor={(t) => t.id}
              horizontal
              nestedScrollEnabled
              pagingEnabled
              initialScrollIndex={Platform.isTV ? 0 : HOME_TAB_INDEX}
              getItemLayout={(_, index) => ({
                length: screenWidth,
                offset: screenWidth * index,
                index,
              })}
              onLayout={positionInitialTab}
              onScroll={
                ANDROID_NAVIGATION && !Platform.isTV ? followPager : undefined
              }
              scrollEventThrottle={16}
              scrollEnabled={!Platform.isTV && !isLocked}
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={({ nativeEvent }) => {
                if (Platform.isTV || screenWidth <= 0) return;
                const index = Math.max(
                  0,
                  Math.min(
                    TABS.length - 1,
                    Math.round(nativeEvent.contentOffset.x / screenWidth),
                  ),
                );
                pendingTab.current = index;
                setTabIndex(index);
              }}
              renderItem={({ item: t, index }) => (
                <Animated.View
                  style={[
                    { width: screenWidth },
                    layoutDirection(rtl),
                    pageTransitionStyles[Platform.isTV ? tabIndex : index],
                  ]}
                >
                  <View
                    style={[
                      S.pageContent,
                      {
                        paddingTop: Platform.isTV
                          ? insets.top + 14
                          : insets.top + 60,
                        paddingBottom: Platform.isTV
                          ? insets.bottom + 12
                          : ANDROID_NAVIGATION && bottomNavHeight
                            ? bottomNavHeight + SPACING.sm
                            : TAB_BAR_H + insets.bottom + (activeJob ? 54 : 0),
                      },
                    ]}
                  >
                    {t.id === "home" && (
                      <HomeScreen
                        devices={devices}
                        transfers={transfers}
                        transferError={transferError ?? shareError}
                        transferStatus={transferStatus}
                        isSending={isSending}
                        selectedFiles={selectedFiles}
                        isRefreshing={isRefreshing}
                        discoveryEnabled={discoveryEnabled}
                        discoveryStatus={statusMessage}
                        discoveryError={discoveryStartError ?? discoveryError}
                        nearbyAccessMissing={nearbyAccessMissing}
                        onEnableReceiving={
                          ANDROID_NAVIGATION
                            ? openReceive
                            : handleStartDiscovery
                        }
                        incomingApprovalPending={hasPendingApproval}
                        onCreateClipboardBeam={handleCreateClipboardBeam}
                        onSaveCollection={handleSaveCollection}
                        receiverDeviceName={getDefaultDeviceName()}
                        preferTVHistoryControl={
                          Platform.isTV && !activeApproval
                        }
                        onStartDiscovery={handleStartDiscovery}
                        onToggleDiscovery={handleToggleDiscovery}
                        discoveryToggleLocked={discoveryToggleLocked}
                        onPickFiles={pickFilesForSend}
                        onStartTransfer={handleStartTransferRequest}
                        onOpenScanner={openScanner}
                        onGoToTab={goToScreen}
                        onClearFiles={clearSelectedFiles}
                        onCancelTransfer={cancelTransfer}
                      />
                    )}
                    {t.id === "discover" && (
                      <React.Suspense
                        fallback={screenLoading("Loading discovery…")}
                      >
                        <DiscoverScreen
                          devices={devices}
                          isRefreshing={isRefreshing}
                          discoveryEnabled={discoveryEnabled}
                          statusMessage={statusMessage}
                          onRefresh={handleStartDiscovery}
                          onSelectDevice={
                            Platform.isTV && !selectedFiles.length
                              ? undefined
                              : handleStartTransferRequest
                          }
                        />
                      </React.Suspense>
                    )}
                    {t.id === "devices" && (
                      <React.Suspense
                        fallback={screenLoading("Loading devices…")}
                      >
                        <DevicesScreen
                          onPairDevice={openScanner}
                          scrollToTopRequest={devicesScrollRequest}
                          nearby={nearbyProps}
                        />
                      </React.Suspense>
                    )}
                    {t.id === "history" && (
                      <React.Suspense
                        fallback={screenLoading("Loading history…")}
                      >
                        <HistoryScreen
                          transfers={transfers}
                          hasMoreHistory={hasMoreHistory}
                          loadingHistoryPage={loadingHistoryPage}
                          onLoadMoreHistory={loadMoreHistory}
                          active={tabIndex === HISTORY_TAB_INDEX}
                          onRetry={retryTransfer}
                          onCancel={
                            ANDROID_NAVIGATION ? cancelTransfer : undefined
                          }
                          viewRequest={historyView}
                          onClearHistory={clearHistory}
                          onSendReceivedFiles={selectReceivedFiles}
                        />
                      </React.Suspense>
                    )}
                    {Platform.isTV && t.id === "report" && (
                      <BugReportModal
                        inline
                        visible
                        onClose={() => goToTab(HOME_TAB_INDEX)}
                        fallbackVersion={appConfig.expo.version}
                      />
                    )}
                    {Platform.isTV && t.id === "about" && (
                      <LegalDocumentModal
                        inline
                        visible
                        kind="about"
                        sections={DOCUMENT_SECTIONS.about}
                        version={DISPLAY_VERSION}
                        onClose={() => goToTab(HOME_TAB_INDEX)}
                      />
                    )}
                    {t.id === "settings" && (
                      <React.Suspense
                        fallback={screenLoading("Loading settings…")}
                      >
                        <SettingsScreen onClearHistory={clearHistory} />
                      </React.Suspense>
                    )}
                  </View>
                </Animated.View>
              )}
            />
          </View>

          {/* ── Bottom Nav ── */}
          {!Platform.isTV && (
            <View
              pointerEvents="box-none"
              onLayout={
                ANDROID_NAVIGATION
                  ? ({ nativeEvent }) => {
                      setBottomNavHeight(Math.ceil(nativeEvent.layout.height));
                    }
                  : undefined
              }
              style={[S.tabBarWrap, { paddingBottom: bottomNavGap }]}
            >
              {activeJob && !isLocked && tabIndex !== HISTORY_TAB_INDEX && (
                <FocusablePressable
                  accessibilityLabel={`${tr(transferPhaseLabel(activeJob))}. ${tr("Open transfer history")}`}
                  onPress={() => goToTab(HISTORY_TAB_INDEX, "active")}
                  style={[
                    S.activeTransferLink,
                    {
                      backgroundColor: colors.backgroundElevated,
                      borderColor: colors.borderStrong,
                    },
                  ]}
                >
                  <TransferActivity job={activeJob} size={25} />
                  <View style={{ flex: 1 }}>
                    <Text
                      numberOfLines={1}
                      style={{ color: colors.textPrimary, fontWeight: "700" }}
                    >
                      {transferPhaseLabel(activeJob)}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{ color: colors.textSecondary }}
                    >
                      {activeJobs.length > 1
                        ? trCount(
                            "{count} active transfers",
                            activeJobs.length,
                            {},
                            "{count} active transfer",
                          )
                        : (activeJob.fileNames[0] ?? tr("Transfer"))}
                    </Text>
                  </View>
                  <ChevronRight size={16} color={colors.accent} />
                </FocusablePressable>
              )}
              <View
                pointerEvents="box-none"
                style={[
                  S.tabBar,
                  ANDROID_NAVIGATION && S.androidTabBarSpacing,
                  Platform.isTV && S.tvTabBar,
                ]}
              >
                {ANDROID_NAVIGATION && (
                  <View
                    pointerEvents="none"
                    style={[
                      S.tabBarBackground,
                      S.androidTabBarBackground,
                      {
                        backgroundColor: colors.backgroundElevated,
                        borderColor: isDark
                          ? colors.borderStrong
                          : colors.border,
                      },
                      !isDark && { borderWidth: StyleSheet.hairlineWidth },
                    ]}
                  />
                )}
                {!ANDROID_NAVIGATION && !Platform.isTV && (
                  <BlurView
                    intensity={isDark ? 34 : 55}
                    tint={isDark ? "dark" : "light"}
                    pointerEvents="none"
                    style={[
                      S.tabBarBackground,
                      {
                        backgroundColor: isDark
                          ? "rgba(5,43,58,0.88)"
                          : colors.backgroundElevated,
                        borderColor: isDark
                          ? "rgba(128,206,215,0.22)"
                          : colors.border,
                      },
                      !isDark && { borderWidth: StyleSheet.hairlineWidth },
                    ]}
                  />
                )}
                {BOTTOM_TABS.map((id) => {
                  if (id === "home")
                    return <View key={id} style={S.centerGap} />;

                  const tabIndexForItem = TABS.findIndex(
                    (tab) => tab.id === id,
                  );
                  const tab = TABS[tabIndexForItem];
                  const isActive = tabIndex === tabIndexForItem;
                  const Icon = tab.icon;
                  const label = ANDROID_NAVIGATION
                    ? (ANDROID_TAB_LABELS[id] ?? tab.label)
                    : tab.label;
                  return (
                    <FocusablePressable
                      key={id}
                      onLayout={
                        ANDROID_NAVIGATION
                          ? ({ nativeEvent }) =>
                              measureTabCenter(id, nativeEvent.layout)
                          : undefined
                      }
                      accessibilityRole="tab"
                      accessibilityLabel={tr(label)}
                      accessibilityState={{ selected: isActive }}
                      onPress={() => {
                        void haptics.light();
                        goToTab(tabIndexForItem);
                      }}
                      style={[
                        S.tabItem,
                        ANDROID_NAVIGATION && S.labeledTabSpacing,
                      ]}
                      focusedStyle={S.tabItemFocused}
                    >
                      <Icon
                        size={22}
                        color={isActive ? colors.accentLight : colors.textMuted}
                        strokeWidth={isActive ? 2.5 : 1.8}
                      />
                      {ANDROID_NAVIGATION && (
                        <Message
                          numberOfLines={1}
                          style={[
                            S.tabLabel,
                            {
                              color: isActive
                                ? colors.textPrimary
                                : colors.textMuted,
                            },
                          ]}
                          message={label}
                        />
                      )}
                      {!movingDot && (
                        <View
                          pointerEvents="none"
                          style={[
                            S.tabIndicator,
                            ANDROID_NAVIGATION && S.alignedTabIndicator,
                            {
                              backgroundColor: isActive
                                ? colors.accentLight
                                : "transparent",
                            },
                          ]}
                        />
                      )}
                    </FocusablePressable>
                  );
                })}

                <FocusablePressable
                  onLayout={
                    ANDROID_NAVIGATION
                      ? ({ nativeEvent }) =>
                          measureTabCenter("home", nativeEvent.layout)
                      : undefined
                  }
                  accessibilityRole="tab"
                  accessibilityLabel={tr("Home")}
                  accessibilityState={{ selected: tabIndex === HOME_TAB_INDEX }}
                  onPress={() => {
                    void haptics.medium();
                    goToTab(HOME_TAB_INDEX);
                  }}
                  style={[
                    S.centerTab,
                    ANDROID_NAVIGATION && S.androidCenterTab,
                    {
                      backgroundColor: colors.accent,
                      borderColor: colors.background,
                      shadowColor: colors.accentLight,
                    },
                  ]}
                  focusedStyle={S.centerTabFocused}
                >
                  <Home size={27} color="#FFFFFF" strokeWidth={2.1} />
                </FocusablePressable>
                {movingDot ? (
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      S.tabIndicator,
                      S.alignedTabIndicator,
                      {
                        backgroundColor: colors.accentLight,
                        transform: [{ translateX: movingDot }],
                      },
                    ]}
                  />
                ) : (
                  <View
                    pointerEvents="none"
                    style={[
                      S.tabIndicator,
                      S.alignedTabIndicator,
                      {
                        backgroundColor:
                          tabIndex === HOME_TAB_INDEX
                            ? colors.accentLight
                            : "transparent",
                      },
                    ]}
                  />
                )}
              </View>
            </View>
          )}

          {/* ── Drawer ── */}
          <Modal
            visible={showDevicePicker}
            animationType={reduceMotion ? "none" : "fade"}
            transparent
            onRequestClose={closeDevicePicker}
          >
            <View
              style={[
                S.modalContainer,
                layoutDirection(rtl),
                { backgroundColor: "#000A" },
              ]}
            >
              <MotionView
                style={[
                  S.modalContent,
                  { backgroundColor: colors.backgroundElevated },
                ]}
              >
                <View style={[S.modalHeader, LTR_LAYOUT]}>
                  <Smartphone size={24} color={colors.accent} />
                  <Message
                    style={[S.modalTitle, { color: colors.textPrimary }]}
                    message={"Choose a device"}
                  />
                  <FocusablePressable
                    accessibilityLabel={tr("Close device picker")}
                    onPress={closeDevicePicker}
                    style={S.modalClose}
                  >
                    <X size={24} color={colors.textSecondary} />
                  </FocusablePressable>
                </View>
                {pickerFiles && (
                  <Text
                    numberOfLines={1}
                    style={{
                      color: colors.textSecondary,
                      marginBottom: SPACING.sm,
                      direction: "ltr",
                      textAlign: rtl ? "right" : "left",
                      writingDirection:
                        pickerFiles.length === 1 ? "auto" : rtl ? "rtl" : "ltr",
                    }}
                  >
                    {pickerFiles.length === 1
                      ? pickerFiles[0].name
                      : trCount(
                          "{count} files to send",
                          pickerFiles.length,
                          {},
                          "{count} file to send",
                        )}
                  </Text>
                )}
                <ScrollView contentContainerStyle={S.devicePickerList}>
                  {ANDROID_NAVIGATION && (
                    <>
                      {pickerDevices.length === 0 && (
                        <Message
                          style={{
                            color: colors.textSecondary,
                            fontSize: 14,
                            lineHeight: 24,
                            alignSelf: "stretch",
                          }}
                          message={
                            isRefreshing
                              ? "Keep CrossBeam open on both devices."
                              : nearbyAccessMissing
                                ? "Allow nearby access or scan a QR code."
                                : (discoveryError ??
                                  "Open CrossBeam on the other device and tap Receive.")
                          }
                        />
                      )}
                      {!Platform.isTV && (
                        <FocusablePressable
                          onPress={() => {
                            pairingForPicker.current = true;
                            setShowDevicePicker(false);
                            setShowQrPairing(true);
                          }}
                          style={S.devicePickerItem}
                        >
                          <ScanLine size={20} color={colors.accent} />
                          <Message
                            style={{
                              color: colors.textPrimary,
                              flexShrink: 1,
                              fontSize: 15,
                              lineHeight: 24,
                            }}
                            message={"Scan QR"}
                          />
                        </FocusablePressable>
                      )}
                      {(pickerDevices.length === 0 || isRefreshing) && (
                        <FocusablePressable
                          onPress={handleStartDiscovery}
                          accessibilityState={{ busy: isRefreshing }}
                          style={S.devicePickerItem}
                        >
                          {isRefreshing && <CrossBeamActivity size={24} />}
                          <Message
                            style={{ color: colors.textPrimary }}
                            message={
                              isRefreshing
                                ? "Searching…"
                                : nearbyAccessMissing
                                  ? "Allow nearby access"
                                  : "Search again"
                            }
                          />
                        </FocusablePressable>
                      )}
                      {nearbyAccessMissing && (
                        <FocusablePressable
                          onPress={() => {
                            void Linking.openSettings().catch(() => {});
                          }}
                          style={S.devicePickerItem}
                        >
                          <Message
                            style={{ color: colors.textPrimary }}
                            message={"Open Android settings"}
                          />
                        </FocusablePressable>
                      )}
                    </>
                  )}
                  {pickerDevices.map((device, index) => (
                    <FocusablePressable
                      key={device.id}
                      hasTVPreferredFocus={Platform.isTV && index === 0}
                      onPress={() =>
                        sendToDevice(
                          device,
                          pickerFiles ?? undefined,
                          pickerFiles ? openTransferHistory : undefined,
                        )
                      }
                      style={[
                        S.devicePickerItem,
                        {
                          borderColor:
                            targetDevice?.id === device.id
                              ? colors.accent
                              : colors.border,
                          backgroundColor: colors.surface,
                        },
                      ]}
                    >
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                          style={[
                            S.devicePickerName,
                            {
                              color: colors.textPrimary,
                              direction: "ltr",
                              textAlign: rtl ? "right" : "left",
                              writingDirection: "auto",
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {device.name}
                        </Text>
                        <Message
                          style={[
                            S.devicePickerMeta,
                            { color: colors.textSecondary },
                          ]}
                          message={
                            ANDROID_NAVIGATION
                              ? deviceReadinessLabel(device)
                              : (device.statusMessage ??
                                (device.isTransferReady
                                  ? "Ready to share"
                                  : "Nearby"))
                          }
                        />
                      </View>
                      <ChevronRight
                        size={18}
                        color={colors.accent}
                        style={directionalIcon(rtl)}
                      />
                    </FocusablePressable>
                  ))}
                </ScrollView>
              </MotionView>
            </View>
          </Modal>

          {drawerOpen && (
            <Animated.View
              style={[
                S.drawer,
                { start: 0, transform: [{ translateX: drawerX }] },
              ]}
            >
              <ScrollView
                showsVerticalScrollIndicator={false}
                bounces={false}
                overScrollMode="never"
                contentInsetAdjustmentBehavior="never"
                style={{
                  flex: 1,
                  backgroundColor: DRAWER_BACKGROUND,
                  borderEndWidth: isDark ? 0 : 1,
                  borderEndColor: DRAWER_BORDER,
                }}
                contentContainerStyle={[
                  S.drawerInner,
                  layoutDirection(rtl),
                  {
                    paddingTop: insets.top + 12,
                    paddingBottom: insets.bottom + 8,
                  },
                ]}
              >
                {/* Header */}
                <View style={S.drawerHeader}>
                  <View style={[S.drawerHeaderTop, { alignItems: "center" }]}>
                    <CrossBeamWordmark width={196} />
                    <Text
                      style={[
                        S.drawerVersion,
                        {
                          color: DRAWER_TEXT_MUTED,
                          textAlign: rtl ? "right" : "left",
                          writingDirection: rtl ? "rtl" : "ltr",
                          letterSpacing: rtl ? 0 : 1,
                        },
                      ]}
                    >
                      {tr("Version {version}", { version: DISPLAY_VERSION })}
                    </Text>
                  </View>

                  <View
                    style={[
                      S.statusBadge,
                      {
                        backgroundColor: discoveryEnabled
                          ? colors.successMuted
                          : DRAWER_SURFACE_HOVER,
                        borderColor: discoveryEnabled
                          ? `${colors.success}55`
                          : DRAWER_BORDER_STRONG,
                      },
                    ]}
                  >
                    <View
                      style={[
                        S.statusDot,
                        {
                          backgroundColor: discoveryEnabled
                            ? colors.success
                            : DRAWER_TEXT_MUTED,
                        },
                      ]}
                    />
                    <Message
                      style={[
                        S.statusText,
                        {
                          color: discoveryEnabled
                            ? colors.success
                            : DRAWER_TEXT_MUTED,
                        },
                      ]}
                      message={
                        discoveryEnabled ? "Finding devices" : "Not looking"
                      }
                    />
                  </View>
                </View>

                {/* Navigation */}
                <View style={S.drawerSection}>
                  <View style={S.drawerList}>
                    {DRAWER_ITEMS.map((t) => {
                      const routeIndex = TABS.findIndex(
                        (tab) => tab.id === t.id,
                      );
                      const isActive =
                        ANDROID_NAVIGATION && t.id === "settings"
                          ? showSettings
                          : tabIndex === routeIndex;
                      const Icon = t.icon;
                      return (
                        <FocusablePressable
                          key={t.id}
                          hasTVPreferredFocus={Platform.isTV && isActive}
                          onPress={() =>
                            closeDrawerThen(() => {
                              if (ANDROID_NAVIGATION && t.id === "settings") {
                                setShowSettings(true);
                                return;
                              }
                              if (ANDROID_NAVIGATION && t.id === "devices")
                                openNearbyDevices();
                              else goToTab(routeIndex);
                            })
                          }
                          style={[
                            S.drawerItem,
                            isActive && {
                              backgroundColor: isDark
                                ? `${colors.accent}10`
                                : colors.accentHighlight,
                              borderColor: isDark
                                ? `${colors.accent}30`
                                : `${colors.accent}20`,
                            },
                          ]}
                        >
                          <View
                            style={[
                              S.itemIconWrap,
                              isActive && { backgroundColor: colors.accent },
                              !isActive && {
                                backgroundColor: isDark
                                  ? "rgba(255,255,255,0.03)"
                                  : DRAWER_SURFACE_HOVER,
                              },
                            ]}
                          >
                            <Icon
                              size={18}
                              color={
                                isActive
                                  ? "#FFFFFF"
                                  : isDark
                                    ? colors.textSecondary
                                    : DRAWER_TEXT_SECONDARY
                              }
                              strokeWidth={isActive ? 2.5 : 2}
                            />
                          </View>
                          <View style={S.itemTextWrap}>
                            <Message
                              style={[
                                S.itemName,
                                {
                                  color: isActive
                                    ? colors.accent
                                    : DRAWER_TEXT_PRIMARY,
                                },
                                isActive && { fontWeight: "900" },
                              ]}
                              message={t.label}
                            />
                          </View>
                        </FocusablePressable>
                      );
                    })}
                    <FocusablePressable
                      accessibilityLabel={tr("Report a bug")}
                      onPress={() =>
                        closeDrawerThen(() => {
                          setShowBugReport(true);
                        })
                      }
                      style={S.drawerItem}
                      focusedStyle={
                        isDark ? { shadowOpacity: 0, elevation: 0 } : undefined
                      }
                    >
                      <View
                        style={[
                          S.itemIconWrap,
                          { backgroundColor: DRAWER_SURFACE_HOVER },
                        ]}
                      >
                        <Bug
                          size={18}
                          color={DRAWER_TEXT_SECONDARY}
                          strokeWidth={2}
                        />
                      </View>
                      <View style={S.itemTextWrap}>
                        <Message
                          style={[S.itemName, { color: DRAWER_TEXT_PRIMARY }]}
                          message="Report a bug"
                        />
                      </View>
                    </FocusablePressable>
                  </View>
                </View>

                {/* Footer */}
                <View
                  style={[
                    S.drawerFooter,
                    {
                      borderTopColor: DRAWER_BORDER_STRONG,
                    },
                  ]}
                >
                  <View style={[S.legalLinks, LTR_LAYOUT]}>
                    {ANDROID_NAVIGATION && (
                      <FocusablePressable
                        onPress={() =>
                          closeDrawerThen(() => {
                            setDocumentModal({ kind: "about", visible: true });
                          })
                        }
                        style={S.legalLink}
                      >
                        <Info size={16} color={DRAWER_TEXT_SECONDARY} />
                        <Message
                          style={[
                            S.legalLinkText,
                            { color: DRAWER_TEXT_PRIMARY },
                          ]}
                          message="About"
                        />
                      </FocusablePressable>
                    )}
                    <FocusablePressable
                      onPress={() =>
                        closeDrawerThen(() => {
                          setDocumentModal({ kind: "privacy", visible: true });
                        })
                      }
                      style={S.legalLink}
                    >
                      <ShieldCheck size={16} color={DRAWER_TEXT_SECONDARY} />
                      <Message
                        style={[
                          S.legalLinkText,
                          { color: DRAWER_TEXT_PRIMARY },
                        ]}
                        message={"Privacy"}
                      />
                    </FocusablePressable>
                    <FocusablePressable
                      onPress={() =>
                        closeDrawerThen(() => {
                          setDocumentModal({ kind: "terms", visible: true });
                        })
                      }
                      style={S.legalLink}
                    >
                      <FileText size={16} color={DRAWER_TEXT_SECONDARY} />
                      <Message
                        style={[
                          S.legalLinkText,
                          { color: DRAWER_TEXT_PRIMARY },
                        ]}
                        message={"Terms"}
                      />
                    </FocusablePressable>
                  </View>
                  <FocusablePressable
                    onPress={() => {
                      void haptics.light();
                      setThemePreference(isDark ? "light" : "dark");
                    }}
                    style={[
                      S.themeSwitch,
                      {
                        backgroundColor: isDark
                          ? "rgba(255,255,255,0.05)"
                          : DRAWER_SURFACE_HOVER,
                        borderColor: DRAWER_BORDER_STRONG,
                      },
                    ]}
                  >
                    {isDark ? (
                      <Sun size={18} color={colors.warning} strokeWidth={2.2} />
                    ) : (
                      <Moon size={18} color={colors.accent} strokeWidth={2.2} />
                    )}
                    <Message
                      style={[
                        S.themeSwitchText,
                        { color: DRAWER_TEXT_PRIMARY },
                      ]}
                      message={isDark ? "Light Mode" : "Dark Mode"}
                    />
                  </FocusablePressable>
                </View>
              </ScrollView>
            </Animated.View>
          )}

          <BugReportModal
            visible={showBugReport && !isLocked && !activeApproval}
            onClose={() => setShowBugReport(false)}
            fallbackVersion={appConfig.expo.version}
          />

          <LegalDocumentModal
            kind={documentModal.kind}
            visible={documentModal.visible && !activeApproval}
            sections={DOCUMENT_SECTIONS[documentModal.kind]}
            version={DISPLAY_VERSION}
            onClose={closeDocument}
            onOpenDocument={(kind) => setDocumentModal({ kind, visible: true })}
          />

          {/* Incoming transfer approval modal (shows when an approval is active) */}
          <IncomingTransferApprovalModal
            approval={activeApproval}
            onAccept={() =>
              activeApproval
                ? handleApprovalAction(activeApproval.id, "accepted")
                : undefined
            }
            onReject={() =>
              activeApproval
                ? handleApprovalAction(activeApproval.id, "rejected")
                : undefined
            }
            onTrust={() =>
              activeApproval
                ? handleApprovalAction(activeApproval.id, "trusted")
                : undefined
            }
          />
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

const S = StyleSheet.create({
  root: { flex: 1 },
  tvRail: { borderEndWidth: 1, paddingHorizontal: 12, gap: 6 },
  tvRailItem: {
    minHeight: 54,
    borderWidth: 2,
    borderColor: "transparent",
    borderRadius: 10,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  screenLoading: {
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
    padding: SPACING.lg,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.62)",
    zIndex: 100,
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.xl,
  },
  headerCenter: { flexDirection: "row", alignItems: "center", gap: 8 },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 12, fontWeight: "900", letterSpacing: 3 },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  pageContent: { flex: 1, paddingHorizontal: SPACING.xl },

  tabBarWrap: {
    position: "absolute",
    bottom: 0,
    left: SPACING.lg,
    right: SPACING.lg,
    zIndex: 50,
    alignItems: "center",
  },
  activeTransferLink: {
    width: "100%",
    maxWidth: 560,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: SPACING.sm,
  },
  tabBar: {
    width: "100%",
    maxWidth: 560,
    flexDirection: "row",
    height: 66,
    alignItems: "center",
    borderRadius: 27,
    overflow: "visible",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 16,
  },
  tvTabBar: {
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  androidTabBarSpacing: {
    height: "auto",
    minHeight: 66 + HOME_BUTTON_RISE,
    paddingTop: HOME_BUTTON_RISE,
    alignItems: "stretch",
  },
  tabBarBackground: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 27,
    borderWidth: 1,
    overflow: "hidden",
  },
  androidTabBarBackground: { top: HOME_BUTTON_RISE },
  tabItem: {
    flex: 1,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 20,
  },
  tabItemFocused: { borderWidth: 1 },
  labeledTabSpacing: {
    height: "auto",
    minWidth: 0,
    gap: SPACING.xs,
    paddingHorizontal: SPACING.xs,
    paddingTop: SPACING.xs,
    paddingBottom: TAB_INDICATOR_BOTTOM + TAB_INDICATOR_SIZE + SPACING.xs,
  },
  tabLabel: { textAlign: "center", includeFontPadding: false },
  tabIndicator: {
    width: TAB_INDICATOR_SIZE,
    height: TAB_INDICATOR_SIZE,
    borderRadius: 3,
  },
  alignedTabIndicator: {
    position: "absolute",
    bottom: TAB_INDICATOR_BOTTOM,
    left: "50%",
    marginLeft: -TAB_INDICATOR_SIZE / 2,
  },
  centerGap: { flex: 1.08 },
  centerTab: {
    position: "absolute",
    top: -HOME_BUTTON_RISE,
    left: "50%",
    width: 68,
    height: 68,
    marginLeft: -34,
    borderRadius: 34,
    borderWidth: 7,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.34,
    shadowRadius: 12,
    elevation: 18,
  },
  androidCenterTab: { top: 0 },
  centerTabFocused: { borderWidth: 7 },

  drawer: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: DRAWER_W,
    zIndex: 200,
  },
  drawerInner: { flexGrow: 1, paddingHorizontal: SPACING.lg, gap: 20 },
  drawerHeader: { gap: 12, paddingBottom: 4 },
  drawerHeaderTop: { gap: 6 },
  drawerVersion: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    opacity: 0.6,
  },

  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 2,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 0,
    gap: 8,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: "800" },

  drawerSection: { gap: 8 },
  sectionLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.3,
    opacity: 0.7,
  },

  drawerList: { gap: 6 },
  drawerItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 52,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 0,
    borderColor: "transparent",
  },
  itemIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  drawerLabel: { flex: 1, fontSize: 14, fontWeight: "700", letterSpacing: 0.5 },

  // Gesture Helpers
  gestureOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 40,
    zIndex: 1000,
  },

  statsRow: { flexDirection: "row", gap: 8 },
  statBox: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 16,
    alignItems: "center",
    gap: 2,
  },
  statVal: { fontSize: 18, fontWeight: "900" },
  statLabel: { fontSize: 11, fontWeight: "800", textAlign: "center" },

  drawerFooter: {
    paddingTop: 8,
    marginTop: "auto",
    paddingBottom: 4,
    borderTopWidth: 1,
    gap: 6,
  },
  legalLinks: { flexDirection: "row", gap: 2 },
  legalLink: {
    flex: 1,
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 10,
  },
  legalLinkText: {
    fontSize: 12,
    fontWeight: "800",
    flexShrink: 1,
    textAlign: "center",
  },
  themeSwitch: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  themeSwitchText: {
    fontSize: 14,
    fontWeight: "800",
  },
  itemTextWrap: { flex: 1, minWidth: 0 },
  itemName: { fontSize: 15, fontWeight: "600", letterSpacing: 0 },

  modalContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    width: "100%",
    maxHeight: "80%",
    borderRadius: 24,
    padding: 24,
    gap: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  modalTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 1,
  },
  modalClose: {
    padding: 4,
  },
  modalScroll: {
    maxHeight: 400,
  },
  modalText: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "500",
  },
  devicePickerList: { gap: 10 },
  devicePickerItem: {
    minHeight: 62,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  devicePickerName: {
    alignSelf: "stretch",
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 24,
  },
  devicePickerMeta: {
    alignSelf: "stretch",
    fontSize: 13,
    lineHeight: 22,
    fontWeight: "600",
    marginTop: 4,
    textTransform: "capitalize",
  },
});
