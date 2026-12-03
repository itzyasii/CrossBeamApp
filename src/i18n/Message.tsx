import React from "react";
import { Text, TextProps } from "react-native";
import { useLanguage } from "./useLanguage";

/** Use only for application-owned copy, never filenames or device identities. */
export function Message({ message, style, ...props }: TextProps & { message: string }) {
  const { t, rtl } = useLanguage();
  return <Text {...props} style={[{ writingDirection: rtl ? "rtl" : "ltr", textAlign: rtl ? "right" : "left" }, style]}>{t(message)}</Text>;
}
