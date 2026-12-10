import { useLanguage } from "@/i18n/useLanguage";
import { Message } from "@/i18n/Message";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { ImagePlus } from "lucide-react-native";

import { FocusablePressable } from "@/components/FocusablePressable";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { useTheme } from "@/hooks/useTheme";
import { FONT_SIZE, RADIUS, SPACING } from "@/theme/colors";

type Props = {
  compact?: boolean;
  name: string;
  photoUri: string | null;
  visible: boolean;
  onNameChange: (name: string) => void;
  onPhotoChange: (uri: string | null) => void;
  onVisibilityChange: (visible: boolean) => void;
};

export const ProfileEditor = ({
  compact = false,
  name,
  photoUri,
  visible,
  onNameChange,
  onPhotoChange,
  onVisibilityChange,
}: Props) => {
  const { colors } = useTheme();
  const { t, rtl } = useLanguage();
  const [isPickingPhoto, setIsPickingPhoto] = useState(false);

  const choosePhoto = async () => {
    if (isPickingPhoto) return;
    setIsPickingPhoto(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "image/*",
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset || !FileSystem.documentDirectory) {
        throw new Error("Could not access the selected image.");
      }

      const extension = asset.name.match(/\.(jpe?g|png|webp)$/i)?.[1] ?? "jpg";
      const destination = `${FileSystem.documentDirectory}profile-photo-${Date.now()}.${extension}`;
      await FileSystem.copyAsync({ from: asset.uri, to: destination });
      onPhotoChange(destination);
    } catch (error) {
      console.error("[Profile] Could not choose profile photo:", error);
      Alert.alert(
        t("Photo unavailable"),
        t("Choose another image and try again."),
      );
    } finally {
      setIsPickingPhoto(false);
    }
  };

  return (
    <View
      style={[
        S.content,
        { direction: rtl ? "rtl" : "ltr" },
        compact && S.compactContent,
      ]}
    >
      {!Platform.isTV && (
        <View style={S.photoRow}>
          <ProfileAvatar
            photoUri={photoUri}
            name={name}
            size={compact ? 52 : 72}
          />
          <View style={S.photoActions}>
            <FocusablePressable
              accessibilityRole="button"
              disabled={isPickingPhoto}
              onPress={() => void choosePhoto()}
              style={[
                S.photoButton,
                compact && S.compactPhotoButton,
                {
                  backgroundColor: compact
                    ? "transparent"
                    : colors.surfaceHover,
                  borderColor: compact ? "transparent" : colors.border,
                },
              ]}
            >
              <ImagePlus
                size={17}
                color={compact ? colors.accentLight : colors.accent}
              />
              <Message
                style={[S.photoButtonText, { color: colors.textPrimary }]}
                message={
                  isPickingPhoto
                    ? "Opening photos…"
                    : photoUri
                      ? "Change photo"
                      : "Add photo"
                }
              />
            </FocusablePressable>
            {photoUri && (
              <FocusablePressable
                accessibilityRole="button"
                onPress={() => onPhotoChange(null)}
                style={S.removeButton}
              >
                <Message
                  style={[S.removeText, { color: colors.textSecondary }]}
                  message={"Remove photo"}
                />
              </FocusablePressable>
            )}
          </View>
        </View>
      )}

      <View style={S.field}>
        <Message
          style={[S.label, { color: colors.textPrimary }]}
          message={Platform.isTV ? "TV name" : "Display name"}
        />
        <TextInput
          accessibilityLabel={t(Platform.isTV ? "TV name" : "Display name")}
          value={name}
          onChangeText={onNameChange}
          placeholder={t("Optional")}
          placeholderTextColor={colors.textMuted}
          maxLength={40}
          autoCapitalize="words"
          returnKeyType="done"
          style={[
            S.input,
            {
              color: colors.textPrimary,
              textAlign: name.trim()
                ? /^[\s\d\p{P}]*[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/u.test(
                    name,
                  )
                  ? "right"
                  : "left"
                : rtl
                  ? "right"
                  : "left",
              writingDirection: name.trim() ? "auto" : rtl ? "rtl" : "ltr",
              backgroundColor: colors.surfaceHover,
              borderColor: colors.border,
            },
          ]}
        />
      </View>

      <FocusablePressable
        accessibilityRole="switch"
        accessibilityState={{ checked: visible }}
        accessibilityLabel={t("Show profile in nearby search")}
        onPress={() => onVisibilityChange(!visible)}
        style={[S.visibilityRow, { borderTopColor: colors.border }]}
      >
        <View style={S.visibilityCopy}>
          <Message
            style={[S.label, { color: colors.textPrimary }]}
            message={compact ? "Share profile" : "Show in nearby search"}
          />
          <Message
            style={[S.description, { color: colors.textSecondary }]}
            message={
              Platform.isTV
                ? "Nearby devices can see your TV profile."
                : compact
                  ? "Show your name and photo to nearby devices."
                  : "Nearby devices on your local network can see your name and a small profile photo."
            }
          />
        </View>
        <View
          pointerEvents="none"
          style={{ direction: "ltr" }}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <Switch
            value={visible}
            trackColor={{ false: colors.borderStrong, true: colors.accent }}
            thumbColor="#FFFFFF"
          />
        </View>
      </FocusablePressable>
    </View>
  );
};

const S = StyleSheet.create({
  content: { gap: SPACING.lg },
  compactContent: { gap: 16 },
  compactPhotoButton: { minHeight: 44, paddingHorizontal: 8 },
  photoRow: { flexDirection: "row", alignItems: "center", gap: SPACING.md },
  photoActions: { alignItems: "flex-start", gap: SPACING.xs },
  photoButton: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
  },
  photoButtonText: {
    fontSize: FONT_SIZE.sm,
    lineHeight: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  removeButton: { paddingVertical: 4 },
  removeText: { fontSize: FONT_SIZE.xs, fontWeight: "700" },
  field: { gap: SPACING.xs },
  label: { fontSize: 15, lineHeight: 24, fontWeight: "700" },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    fontSize: FONT_SIZE.base,
  },
  visibilityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACING.md,
  },
  visibilityCopy: { flex: 1, minWidth: 0, gap: 4 },
  description: { fontSize: 13, lineHeight: 23 },
});
