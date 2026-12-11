import {
  layoutDirection,
  LTR_LAYOUT,
  physicalPage,
  logicalPage,
} from "@/i18n/rtl";
import { useLanguage } from "@/i18n/useLanguage";
import { LANGUAGES } from "@/i18n/catalog";
import { Message } from "@/i18n/Message";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import {
  ArrowRight,
  ArrowLeft,
  Smartphone,
  Download,
  ScanLine,
  Bookmark,
  History,
  Tv,
  ShieldCheck,
  UserRound,
  Wifi,
  Bell,
} from "lucide-react-native";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";
import { useMotion } from "@/theme/motion";
import { LinearGradient } from "expo-linear-gradient";
import { CrossBeamWordmark } from "@/components/CrossBeamLogo";
import { CrossBeamActivity } from "@/components/CrossBeamActivity";
import { FocusablePressable } from "@/components/FocusablePressable";
import { GlassCard } from "@/components/GlassCard";
import { ProfileEditor } from "@/components/ProfileEditor";
import { useAppStore } from "@/store";
import { configureAlwaysReady } from "@/hooks/useAlwaysReady";
import { useTheme } from "@/hooks/useTheme";
import { FONT_SIZE, RADIUS, SPACING } from "@/theme/colors";

const mobileSteps = [
  {
    title: "From your phone to the big screen.",
    subtitle:
      "Beam files to your TV or another Android phone. No cloud needed.",
    features: [
      {
        icon: Tv,
        title: "Phone to TV",
        detail: "Send photos, videos and files to Android TV or Google TV.",
      },
      {
        icon: Smartphone,
        title: "Phone to phone",
        detail: "Send and receive files directly between Android phones.",
      },
    ],
  },
  {
    title: "Connect in seconds.",
    subtitle: "Find nearby phones and TVs, or pair using a QR code.",
    features: [
      {
        icon: ScanLine,
        title: "Scan to pair",
        detail: "Scan the code on your TV or another phone.",
      },
      {
        icon: Bookmark,
        title: "Save familiar devices",
        detail: "Save your TV and familiar phones for quick access.",
      },
      {
        icon: History,
        title: "Find your transfers",
        detail: "Track progress and find received files.",
      },
    ],
  },
];

const tvSteps = [
  {
    title: "Your TV, connected.",
    subtitle: "Receive files from nearby phones running CrossBeam.",
    features: [
      {
        icon: ScanLine,
        title: "Pair from your phone",
        detail: "Scan the pairing code on the TV Home screen using CrossBeam.",
      },
      {
        icon: Download,
        title: "Receive files",
        detail: "Accept an incoming request with your remote.",
      },
    ],
  },
  {
    title: "Simple by design.",
    subtitle: "Navigate with your remote, without leaving your local network.",
    features: [
      {
        icon: Tv,
        title: "Ready to receive",
        detail:
          "Keep CrossBeam open. The pairing code can be hidden and revealed anytime.",
      },
      {
        icon: History,
        title: "Your received files",
        detail:
          "Find completed transfers in History and open compatible files.",
      },
      {
        icon: ShieldCheck,
        title: "You're in control",
        detail: "Manage TV receiving preferences in Settings.",
      },
    ],
  },
  {
    title: "Ready, even when you’re away.",
    subtitle:
      "Receive files while using other apps on this TV. Optional, and you can turn it off in Settings.",
    features: [
      {
        icon: Wifi,
        title: "Stay discoverable",
        detail: "Keep this TV available on your local network.",
      },
      {
        icon: ShieldCheck,
        title: "Trusted senders",
        detail: "Automatically receive from devices you have authorized.",
      },
      {
        icon: Bell,
        title: "Transfer notifications",
        detail: "See requests and progress where supported by your TV.",
      },
    ],
  },
];

export const OnboardingScreen = () => {
  const { colors, isDark } = useTheme();
  const { t, rtl } = useLanguage();
  const saveProfile = useAppStore((state) => state.saveProfile);
  const themePreference = useAppStore((state) => state.themePreference);
  const setThemePreference = useAppStore((state) => state.setThemePreference);
  const languagePreference = useAppStore((state) => state.languagePreference);
  const setLanguagePreference = useAppStore((state) => state.setLanguagePreference);
  const currentName = useAppStore((state) => state.profileName);
  const currentPhotoUri = useAppStore((state) => state.profilePhotoUri);
  const currentVisibility = useAppStore((state) => state.profileVisible);
  const [name, setName] = useState(currentName);
  const [photoUri, setPhotoUri] = useState(currentPhotoUri);
  const [visible, setVisible] = useState(currentVisibility);
  const [step, setStep] = useState(0);
  const [alwaysReady, setAlwaysReady] = useState(false);
  const { reduceMotion } = useMotion();
  const pager = useRef<ScrollView>(null);
  const pendingStep = useRef<number | null>(null);
  const pagerOffset = useRef(0);
  const stepRef = useRef(0);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const scroll = useRef<ScrollView>(null);
  const { width, height } = useWindowDimensions();
  const wide = Platform.isTV || (width > 720 && width > height);
  const steps = Platform.isTV ? tvSteps : mobileSteps;
  const profileStep = step === steps.length;
  const readyStep = Platform.isTV && step === 2;
  const compact = !Platform.isTV && !wide;

  const finish = async (skip = false) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      if (Platform.isTV && alwaysReady) {
        try {
          await configureAlwaysReady(true, false);
        } catch (error) {
          console.warn("[Onboarding] Always Ready could not start:", error);
          Alert.alert(
            t("Always Ready unavailable"),
            t(
              "You can still use CrossBeam. Try enabling Always Ready again in Settings.",
            ),
          );
        }
      }
      await saveProfile({
        profileName: skip ? currentName : name,
        profilePhotoUri: skip ? currentPhotoUri : photoUri,
        profileVisible: skip ? currentVisibility : visible,
        profileSetupComplete: true,
      });
    } catch (error) {
      console.error("[Onboarding] Could not save device profile:", error);
      Alert.alert(
        t("Couldn't complete setup"),
        t("Please try again. You can skip profile setup."),
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const commitStep = (next: number) => {
    const bounded = Math.max(0, Math.min(steps.length, next));
    stepRef.current = bounded;
    setStep(bounded);
  };

  useEffect(() => {
    if (Platform.isTV) return;
    pendingStep.current = null;
    pagerOffset.current =
      physicalPage(stepRef.current, steps.length + 1, rtl) * width;
    pager.current?.scrollTo({ x: pagerOffset.current, animated: false });
  }, [width, rtl, steps.length]);

  const navigate = (next: number) => {
    if (
      savingRef.current ||
      next < 0 ||
      next > steps.length ||
      next === stepRef.current ||
      pendingStep.current !== null
    )
      return;
    Keyboard.dismiss();
    if (Platform.isTV) {
      commitStep(next);
      scroll.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    pendingStep.current = reduceMotion ? null : next;
    commitStep(next);
    pager.current?.scrollTo({
      x: width * physicalPage(next, steps.length + 1, rtl),
      animated: !reduceMotion,
    });
  };

  const settlePager = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offset = event.nativeEvent.contentOffset.x;
    pagerOffset.current = offset;
    pendingStep.current = null;
    commitStep(logicalPage(Math.round(offset / width), steps.length + 1, rtl));
  };

  const renderPage = (index: number) => {
    const profileStep = index === steps.length;
    const page = steps[index];
    const welcome = compact && index === 0;
    return (
      <Animated.View
        entering={
          Platform.isTV
            ? FadeInDown.duration(240).reduceMotion(ReduceMotion.System)
            : undefined
        }
        style={[S.page, wide && S.widePage, compact && S.compactPage]}
      >
        <View
          style={[S.intro, wide && S.wideColumn, compact && S.compactIntro]}
        >
          {welcome && (
            <View
              accessibilityLabel={t("CrossBeam phone to TV sharing")}
              style={[
                S.welcomeMark,
                {
                  backgroundColor: colors.accentHighlight,
                  borderColor: colors.border,
                },
              ]}
            >
              <Smartphone
                size={32}
                color={colors.textPrimary}
                strokeWidth={1.7}
              />
              <CrossBeamActivity
                size={height < 650 ? 44 : 56}
                repeat={index === step}
                mode="sending"
              />
              <Tv size={48} color={colors.accentLight} strokeWidth={1.7} />
            </View>
          )}
          {!welcome &&
            (profileStep ? (
              !compact && (
                <View
                  style={[
                    S.profileIcon,
                    { backgroundColor: colors.accentHighlight },
                  ]}
                >
                  <UserRound size={34} color={colors.accentLight} />
                </View>
              )
            ) : (
              <CrossBeamActivity
                size={wide ? 90 : 72}
                repeat={index === step}
                mode={index === 0 ? "sending" : "waiting"}
              />
            ))}
          <Message
            style={[S.eyebrow, { color: colors.accentLight }]}
            message={
              profileStep
                ? "OPTIONAL SETUP"
                : index === 0
                  ? "WELCOME TO CROSSBEAM"
                  : Platform.isTV && index === 2
                    ? "ALWAYS READY"
                    : "QUICK GUIDE"
            }
          />
          <Message
            accessibilityRole="header"
            style={[
              S.title,
              { color: colors.textPrimary },
              (wide || compact) && { textAlign: rtl ? "right" : "left" },
              compact && S.compactTitle,
              Platform.isTV && S.tvTitle,
              welcome && S.welcomeTitle,
            ]}
            message={
              profileStep
                ? compact
                  ? "Your device."
                  : "Make this device yours."
                : page.title
            }
          />
          <Message
            style={[
              S.subtitle,
              { color: colors.textSecondary },
              (wide || compact) && { textAlign: rtl ? "right" : "left" },
              compact && S.compactSubtitle,
              Platform.isTV && S.tvSubtitle,
            ]}
            message={
              profileStep
                ? Platform.isTV
                  ? "Give your TV a recognizable name, or use its default name. Change it anytime in Settings."
                  : "Add a name or photo, or skip for now."
                : page.subtitle
            }
          />
        </View>
        {!Platform.isTV && index === 0 && (
          <View
            style={[
              S.preferences,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={S.preferenceGroup}>
              <Message
                style={[S.preferenceTitle, { color: colors.textPrimary }]}
                message="Appearance"
              />
              <View style={S.preferenceOptions}>
                {(["system", "light", "dark"] as const).map((option) => (
                  <FocusablePressable
                    key={option}
                    accessibilityRole="button"
                    accessibilityState={{ selected: themePreference === option }}
                    onPress={() => void setThemePreference(option)}
                    style={[
                      S.preferenceChip,
                      {
                        backgroundColor:
                          themePreference === option
                            ? colors.accentHighlight
                            : colors.surfaceHover,
                        borderColor:
                          themePreference === option
                            ? colors.accent
                            : colors.border,
                      },
                    ]}
                  >
                    <Message
                      style={[
                        S.preferenceChipText,
                        {
                          color:
                            themePreference === option
                              ? colors.accentLight
                              : colors.textSecondary,
                        },
                      ]}
                      message={
                        option === "system"
                          ? "System"
                          : option === "light"
                            ? "Light"
                            : "Dark"
                      }
                    />
                  </FocusablePressable>
                ))}
              </View>
            </View>
            {!Platform.isTV && (
              <View style={S.preferenceGroup}>
                <Message
                  style={[S.preferenceTitle, { color: colors.textPrimary }]}
                  message="Language"
                />
                <ScrollView
                  horizontal
                  nestedScrollEnabled
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={S.languageOptions}
                >
                  {LANGUAGES.map((option) => {
                    const selected = languagePreference === option.id;
                    return (
                      <FocusablePressable
                        key={option.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={
                          option.id === "system"
                            ? "System language"
                            : option.englishName
                        }
                        onPress={() =>
                          void setLanguagePreference(option.id)
                        }
                        style={[
                          S.preferenceChip,
                          {
                            backgroundColor: selected
                              ? colors.accentHighlight
                              : colors.surfaceHover,
                            borderColor: selected
                              ? colors.accent
                              : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            S.preferenceChipText,
                            {
                              color: selected
                                ? colors.accentLight
                                : colors.textSecondary,
                            },
                          ]}
                        >
                          {option.id === "system"
                            ? "System"
                            : option.name}
                        </Text>
                      </FocusablePressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}
          </View>
        )}
        {profileStep ? (
          compact ? (
            <ProfileEditor
              compact
              name={name}
              photoUri={photoUri}
              visible={visible}
              onNameChange={setName}
              onPhotoChange={setPhotoUri}
              onVisibilityChange={setVisible}
            />
          ) : (
            <GlassCard
              padding={SPACING.lg}
              style={wide ? S.wideColumn : undefined}
            >
        {Platform.isTV && profileStep && (
          <View
            style={[
              S.preferences,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={S.preferenceGroup}>
              <Message
                style={[S.preferenceTitle, { color: colors.textPrimary }]}
                message="Appearance"
              />
              <View style={S.preferenceOptions}>
                {(["system", "light", "dark"] as const).map((option) => (
                  <FocusablePressable
                    key={option}
                    accessibilityRole="button"
                    accessibilityState={{ selected: themePreference === option }}
                    onPress={() => void setThemePreference(option)}
                    style={[
                      S.preferenceChip,
                      {
                        backgroundColor:
                          themePreference === option
                            ? colors.accentHighlight
                            : colors.surfaceHover,
                        borderColor:
                          themePreference === option
                            ? colors.accent
                            : colors.border,
                      },
                    ]}
                  >
                    <Message
                      style={[
                        S.preferenceChipText,
                        {
                          color:
                            themePreference === option
                              ? colors.accentLight
                              : colors.textSecondary,
                        },
                      ]}
                      message={
                        option === "system"
                          ? "System"
                          : option === "light"
                            ? "Light"
                            : "Dark"
                      }
                    />
                  </FocusablePressable>
                ))}
              </View>
            </View>
            {!Platform.isTV && (
              <View style={S.preferenceGroup}>
                <Message
                  style={[S.preferenceTitle, { color: colors.textPrimary }]}
                  message="Language"
                />
                <ScrollView
                  horizontal
                  nestedScrollEnabled
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={S.languageOptions}
                >
                  {LANGUAGES.map((option) => {
                    const selected = languagePreference === option.id;
                    return (
                      <FocusablePressable
                        key={option.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={
                          option.id === "system"
                            ? "System language"
                            : option.englishName
                        }
                        onPress={() =>
                          void setLanguagePreference(option.id)
                        }
                        style={[
                          S.preferenceChip,
                          {
                            backgroundColor: selected
                              ? colors.accentHighlight
                              : colors.surfaceHover,
                            borderColor: selected
                              ? colors.accent
                              : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            S.preferenceChipText,
                            {
                              color: selected
                                ? colors.accentLight
                                : colors.textSecondary,
                            },
                          ]}
                        >
                          {option.id === "system"
                            ? "System"
                            : option.name}
                        </Text>
                      </FocusablePressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}
          </View>
        )}
              <ProfileEditor
                name={name}
                photoUri={photoUri}
                visible={visible}
                onNameChange={setName}
                onPhotoChange={setPhotoUri}
                onVisibilityChange={setVisible}
              />
            </GlassCard>
          )
        ) : (
          <View
            style={[
              S.features,
              wide && S.wideColumn,
              compact && S.compactFeatures,
              Platform.isTV && S.tvFeatures,
            ]}
          >
            {page.features.map(({ icon: Icon, title, detail }) => (
              <View
                key={title}
                style={[
                  S.feature,
                  {
                    backgroundColor: compact ? "transparent" : colors.surface,
                    borderColor: colors.border,
                  },
                  compact && S.compactFeature,
                  Platform.isTV && S.tvFeature,
                ]}
              >
                <View
                  style={[
                    S.featureIcon,
                    { backgroundColor: colors.accentHighlight },
                    compact && S.compactFeatureIcon,
                    Platform.isTV && S.tvFeatureIcon,
                  ]}
                >
                  <Icon size={23} color={colors.accentLight} />
                </View>
                <View style={S.featureCopy}>
                  <Message
                    style={[
                      S.featureTitle,
                      { color: colors.textPrimary },
                      Platform.isTV && S.tvFeatureTitle,
                    ]}
                    message={title}
                  />
                  <Message
                    style={[
                      S.featureDetail,
                      { color: colors.textSecondary },
                      Platform.isTV && S.tvFeatureDetail,
                    ]}
                    message={detail}
                  />
                </View>
              </View>
            ))}
          </View>
        )}
      </Animated.View>
    );
  };

  return (
    <SafeAreaView
      style={[
        S.safeArea,
        layoutDirection(rtl),
        { backgroundColor: colors.background },
      ]}
    >
      <StatusBar style={isDark ? "light" : "dark"} />
      <LinearGradient
        pointerEvents="none"
        colors={[colors.accentHighlight, "transparent"]}
        style={StyleSheet.absoluteFill}
      />
      <View style={[S.top, wide && S.wideTop]}>
        <CrossBeamWordmark width={150} />
        <FocusablePressable
          accessibilityLabel={t("Skip onboarding and go to Home")}
          disabled={saving}
          onPress={() => void finish(true)}
          style={S.skipButton}
        >
          <Message
            style={[S.skipText, { color: colors.accentLight }]}
            message="Skip"
          />
        </FocusablePressable>
      </View>
      {Platform.isTV ? (
        <View style={S.tvContent}>
          <React.Fragment key={step}>{renderPage(step)}</React.Fragment>
        </View>
      ) : (
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          directionalLockEnabled
          disableIntervalMomentum
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          scrollEnabled={!saving}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          style={[S.pager, LTR_LAYOUT]}
          scrollEventThrottle={16}
          onScroll={(event) => {
            pagerOffset.current = event.nativeEvent.contentOffset.x;
            const target = pendingStep.current;
            if (
              target !== null &&
              Math.abs(
                pagerOffset.current -
                  physicalPage(target, steps.length + 1, rtl) * width,
              ) < 1
            )
              pendingStep.current = null;
          }}
          onScrollBeginDrag={() => {
            pendingStep.current = null;
            Keyboard.dismiss();
          }}
          onScrollEndDrag={(event) => {
            const offset = event.nativeEvent.contentOffset.x;
            const projected = event.nativeEvent.targetContentOffset?.x;
            if (typeof projected === "number") {
              commitStep(
                logicalPage(
                  Math.round(projected / width),
                  steps.length + 1,
                  rtl,
                ),
              );
            } else if (
              Math.abs(offset - Math.round(offset / width) * width) < 1
            ) {
              commitStep(
                logicalPage(Math.round(offset / width), steps.length + 1, rtl),
              );
            }
          }}
          onMomentumScrollEnd={settlePager}
        >
          {Array.from({ length: steps.length + 1 }, (_, physical) => {
            const index = logicalPage(physical, steps.length + 1, rtl);
            return (
              <View
                key={index}
                style={[{ width, flex: 1 }, layoutDirection(rtl)]}
                accessibilityElementsHidden={index !== step}
                importantForAccessibility={
                  index === step ? "auto" : "no-hide-descendants"
                }
              >
                <ScrollView
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={[
                    S.content,
                    wide && S.wideContent,
                    compact && S.compactContent,
                  ]}
                >
                  {renderPage(index)}
                </ScrollView>
              </View>
            );
          })}
        </ScrollView>
      )}

      <View
        style={[
          S.footer,
          wide && S.wideTop,
          Platform.isTV && S.tvFooter,
          compact && S.mobileFooter,
        ]}
      >
        <View
          style={S.dots}
          accessibilityLabel={t("Step {current} of {total}", {
            current: step + 1,
            total: steps.length + 1,
          })}
        >
          {Array.from({ length: steps.length + 1 }, (_, index) => (
            <View
              key={index}
              style={[
                S.dot,
                {
                  width: step === index ? 24 : 7,
                  backgroundColor:
                    step === index ? colors.accentLight : colors.borderStrong,
                },
              ]}
            />
          ))}
        </View>
        <View style={[S.actions, !Platform.isTV && S.mobileActions]}>
          {Platform.isTV && step > 0 && (
            <FocusablePressable
              accessibilityLabel={t("Previous step")}
              disabled={saving}
              onPress={() => navigate(step - 1)}
              style={[S.back, { backgroundColor: colors.surfaceHover }]}
            >
              {rtl ? (
                <ArrowRight size={22} color={colors.textPrimary} />
              ) : (
                <ArrowLeft size={22} color={colors.textPrimary} />
              )}
            </FocusablePressable>
          )}
          <FocusablePressable
            hasTVPreferredFocus
            disabled={saving}
            onPress={() => {
              if (readyStep) setAlwaysReady(true);
              if (profileStep) {
                void finish();
              } else {
                navigate(step + 1);
              }
            }}
            style={[S.primary, { backgroundColor: colors.accent }]}
          >
            <Text style={S.primaryText}>
              {t(
                saving
                  ? "Opening…"
                  : profileStep
                    ? "Get started"
                    : readyStep
                      ? "Enable Always Ready"
                      : "Next",
              )}
            </Text>
            {!saving &&
              (rtl ? (
                <ArrowLeft size={20} color="#FFFFFF" />
              ) : (
                <ArrowRight size={20} color="#FFFFFF" />
              ))}
          </FocusablePressable>
        </View>
        {readyStep && (
          <FocusablePressable
            disabled={saving}
            onPress={() => {
              setAlwaysReady(false);
              navigate(step + 1);
            }}
            style={S.skipButton}
          >
            <Text style={[S.skipText, { color: colors.textSecondary }]}>
              {t("Maybe later")}
            </Text>
          </FocusablePressable>
        )}
        {Platform.isTV && profileStep && (
          <FocusablePressable
            disabled={saving}
            onPress={() => void finish(true)}
            style={S.skipButton}
          >
            <Text style={[S.skipText, { color: colors.textSecondary }]}>
              {t("Set up later")}
            </Text>
          </FocusablePressable>
        )}
      </View>
    </SafeAreaView>
  );
};

import { tvSize } from "@/theme/tv";

const S = StyleSheet.create({
  safeArea: { flex: 1 },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingVertical: 8,
  },
  wideTop: { paddingHorizontal: 40 },
  pager: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  wideContent: { paddingHorizontal: 40 },
  page: { gap: 24, width: "100%", maxWidth: 480, alignSelf: "center" },
  widePage: {
    flexDirection: "row",
    alignItems: "center",
    maxWidth: 1080,
    gap: 24,
  },
  wideColumn: { flex: 1, minWidth: 0, alignItems: undefined },
  intro: { gap: 10, alignItems: "center" },
  tvIntro: { gap: 6 },
  tvTitle: { fontSize: 30, lineHeight: 36 },
  tvSubtitle: { fontSize: 17, lineHeight: 22 },
  profileIcon: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 1.5 },
  title: {
    fontSize: tvSize(FONT_SIZE.xxl, 36),
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: -0.8,
  },
  subtitle: {
    fontSize: tvSize(FONT_SIZE.base, 20),
    lineHeight: tvSize(22, 26),
    textAlign: "center",
    maxWidth: 420,
  },
  preferences: {
    width: "100%",
    gap: 14,
    padding: 14,
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  preferenceGroup: { gap: 8 },
  preferenceTitle: { fontSize: tvSize(FONT_SIZE.sm, 18), fontWeight: "800" },
  preferenceOptions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  languageOptions: { flexDirection: "row", gap: 8, paddingRight: 8 },
  preferenceChip: {
    minHeight: tvSize(38, 46),
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  preferenceChipText: { fontSize: tvSize(FONT_SIZE.sm, 18), fontWeight: "700" },
  features: { gap: 10 },
  tvFeatures: { gap: 8 },
  tvFeature: { padding: 9, gap: 10 },
  tvFeatureIcon: { width: 38, height: 38, borderRadius: 12 },
  tvFeatureTitle: { fontSize: 17, lineHeight: 21 },
  tvFeatureDetail: { fontSize: 15, lineHeight: 20 },
  feature: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: RADIUS.md,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  featureCopy: { flex: 1, gap: 4 },
  featureTitle: { fontSize: tvSize(FONT_SIZE.base, 20), fontWeight: "800" },
  featureDetail: {
    fontSize: tvSize(FONT_SIZE.sm, 18),
    lineHeight: tvSize(19, 26),
  },
  footer: { paddingHorizontal: 24, paddingVertical: 12, gap: 12 },
  tvFooter: { paddingHorizontal: 40, paddingBottom: 12, paddingTop: 6, gap: 8 },
  compactContent: {
    justifyContent: "flex-start",
    paddingTop: 16,
    paddingBottom: 16,
  },
  welcomeMark: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 22,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 16,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  welcomeTitle: { fontSize: 30 },
  compactFeatures: { gap: 4 },
  compactPage: { gap: 20 },
  compactIntro: { alignItems: "flex-start", gap: 6 },
  compactTitle: { fontSize: 28, letterSpacing: -0.5 },
  compactSubtitle: {
    fontSize: tvSize(FONT_SIZE.sm, 18),
    lineHeight: tvSize(20, 26),
  },
  compactFeature: { borderWidth: 0, paddingHorizontal: 0, paddingVertical: 8 },
  compactFeatureIcon: { width: 38, height: 38, borderRadius: 12 },
  mobileFooter: { paddingBottom: 40, paddingTop: 8, gap: 12 },
  mobileActions: { width: "100%", maxWidth: 480 },
  dots: {
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  dot: { height: 7, borderRadius: 4 },
  actions: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  primary: {
    flex: 1,
    minHeight: tvSize(52, 54),
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  primaryText: {
    color: "#FFFFFF",
    fontSize: tvSize(FONT_SIZE.base, 20),
    fontWeight: "800",
  },
  back: {
    minWidth: 52,
    minHeight: tvSize(52, 54),
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  skipButton: {
    minHeight: tvSize(44, 54),
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  skipText: { fontSize: tvSize(FONT_SIZE.sm, 18), fontWeight: "800" },
});
