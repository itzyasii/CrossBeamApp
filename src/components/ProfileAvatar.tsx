import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { CircleUserRound } from "lucide-react-native";

import { useTheme } from "@/hooks/useTheme";
import { FONT_SIZE } from "@/theme/colors";

export const ProfileAvatar = ({
  photoUri,
  photoBase64,
  name,
  size = 56,
}: {
  photoUri?: string | null;
  photoBase64?: string;
  name?: string;
  size?: number;
}) => {
  const { colors } = useTheme();
  const source = photoBase64
    ? {
        uri: `data:image/${photoBase64.startsWith("UklGR") ? "webp" : "jpeg"};base64,${photoBase64}`,
      }
    : photoUri
      ? { uri: photoUri }
      : undefined;

  return (
    <View
      style={[
        S.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.accentHighlight,
        },
      ]}
    >
      {source ? (
        <Image source={source} style={S.avatarImage} />
      ) : name?.trim() ? (
        <Text style={[S.initial, { color: colors.accent }]}>
          {name.trim().charAt(0).toUpperCase()}
        </Text>
      ) : (
        <CircleUserRound size={Math.round(size * 0.55)} color={colors.accent} />
      )}
    </View>
  );
};

const S = StyleSheet.create({
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: { width: "100%", height: "100%" },
  initial: { fontSize: FONT_SIZE.xl, fontWeight: "900" },
});
