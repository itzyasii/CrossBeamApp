import React, { useState } from "react";
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { UserRound } from "lucide-react-native";

import { FocusablePressable } from "@/components/FocusablePressable";
import { GlassCard } from "@/components/GlassCard";
import { ProfileEditor } from "@/components/ProfileEditor";
import { useAppStore } from "@/store";
import { useTheme } from "@/hooks/useTheme";
import { FONT_SIZE, SPACING } from "@/theme/colors";

export const OnboardingScreen = () => {
  const { colors } = useTheme();
  const saveProfile = useAppStore((state) => state.saveProfile);
  const currentName = useAppStore((state) => state.profileName);
  const currentPhotoUri = useAppStore((state) => state.profilePhotoUri);
  const currentVisibility = useAppStore((state) => state.profileVisible);
  const [name, setName] = useState(currentName);
  const [photoUri, setPhotoUri] = useState(currentPhotoUri);
  const [visible, setVisible] = useState(currentVisibility);
  const [saving, setSaving] = useState(false);

  const finish = async (skip = false) => {
    if (saving) return;
    setSaving(true);
    try {
      await saveProfile({
        profileName: skip ? "" : name,
        profilePhotoUri: skip ? null : photoUri,
        profileVisible: skip ? false : visible,
        profileSetupComplete: true,
      });
    } catch (error) {
      console.error("[Onboarding] Could not save device profile:", error);
      Alert.alert(
        "Profile update incomplete",
        "Some details may not have been saved or shared. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[S.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={S.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={S.header}>
          <View style={[S.icon, { backgroundColor: colors.accentHighlight }]}>
            <UserRound size={28} color={colors.accent} />
          </View>
          <Text style={[S.title, { color: colors.textPrimary }]}>
            Make this device yours
          </Text>
          <Text style={[S.subtitle, { color: colors.textSecondary }]}>
            Add a name or photo so your devices are easy to recognize. You can
            change this anytime in Settings.
          </Text>
        </View>

        <GlassCard padding={SPACING.lg}>
          <ProfileEditor
            name={name}
            photoUri={photoUri}
            visible={visible}
            onNameChange={setName}
            onPhotoChange={setPhotoUri}
            onVisibilityChange={setVisible}
          />
        </GlassCard>

        <FocusablePressable
          accessibilityRole="button"
          disabled={saving}
          onPress={() => void finish()}
          style={[S.primaryButton, { backgroundColor: colors.accent }]}
        >
          <Text style={S.primaryText}>{saving ? "Saving…" : "Continue"}</Text>
        </FocusablePressable>
        <FocusablePressable
          accessibilityRole="button"
          disabled={saving}
          onPress={() => void finish(true)}
          style={S.skipButton}
        >
          <Text style={[S.skipText, { color: colors.textSecondary }]}>
            Set up later
          </Text>
        </FocusablePressable>
      </ScrollView>
    </SafeAreaView>
  );
};

const S = StyleSheet.create({
  safeArea: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    gap: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xl,
  },
  header: { alignItems: "center", gap: SPACING.sm },
  icon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: SPACING.xs,
  },
  title: {
    fontSize: FONT_SIZE.xxl,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: -0.5,
  },
  subtitle: {
    maxWidth: 380,
    fontSize: FONT_SIZE.sm,
    lineHeight: 21,
    textAlign: "center",
  },
  primaryButton: {
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  primaryText: {
    color: "#FFFFFF",
    fontSize: FONT_SIZE.base,
    fontWeight: "800",
  },
  skipButton: { alignSelf: "center", paddingVertical: SPACING.sm },
  skipText: { fontSize: FONT_SIZE.sm, fontWeight: "700" },
});
