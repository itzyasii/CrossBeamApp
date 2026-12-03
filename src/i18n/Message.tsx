import React from "react";
import { Text, TextProps, StyleSheet } from "react-native";
import { useLanguage } from "./useLanguage";

/** Direction follows the actual displayed copy, including English fallback. */
export const Message = React.memo(function Message({ message, style, ...props }: TextProps & { message: string }) {
  const { t, rtl } = useLanguage();
  const translated = t(message);
  const isRtlText = rtl && /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/.test(translated);
  return <Text {...props} style={[isRtlText ? S.rtl : S.ltr, style]}>{translated}</Text>;
});
const S = StyleSheet.create({
  rtl: { writingDirection: "rtl", textAlign: "right" },
  ltr: { writingDirection: "ltr", textAlign: "left" },
});
