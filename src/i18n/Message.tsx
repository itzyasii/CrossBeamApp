import React from "react";
import { Text, TextProps } from "react-native";
import { useLanguage } from "./useLanguage";

/** Use only for application-owned copy, never filenames or device identities. */
export function Message({ message, style, ...props }: TextProps & { message: string }) {
  const { t, rtl } = useLanguage();
  return <Text {...props} style={[style, rtl && { writingDirection: "rtl" }]}>{t(message)}</Text>;
}
