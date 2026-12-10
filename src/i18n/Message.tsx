import React from "react";
import { I18nManager, Text, TextProps, StyleSheet } from "react-native";
import { useLanguage } from "./useLanguage";

/** Android resolves left/right gravity against the host's resolved layout direction.
 * Use a physical LTR text layout island and explicitly select text alignment.
 * The Unicode paragraph direction is independent of the surrounding Yoga row.
 */
export const Message = React.memo(function Message({
  message,
  style,
  ...props
}: TextProps & { message: string }) {
  const { t, rtl } = useLanguage();
  const translated = t(message);
  const isRtlText =
    rtl && /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/.test(translated);
  const flat = StyleSheet.flatten(style);
  const centered = flat?.textAlign === "center";
  const align = centered ? "center" : isRtlText ? "right" : "left";
  // Android's text alignment uses relative gravity; keep its native direction
  // consistent with the OS and compensate if the host itself is RTL.
  const physicalAlign =
    I18nManager.isRTL && align !== "center"
      ? align === "right"
        ? "left"
        : "right"
      : align;
  return (
    <Text
      {...props}
      style={[
        style,
        {
          direction: "ltr",
          textAlign: physicalAlign,
          writingDirection: isRtlText ? "rtl" : "ltr",
        },
        isRtlText && { letterSpacing: 0 },
      ]}
    >
      {translated}
    </Text>
  );
});
