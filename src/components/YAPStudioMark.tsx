import React from "react";
import Svg, { Path } from "react-native-svg";

type Props = { size?: number; monochrome?: boolean };

/** YAP Studio's app-icon monogram, traced from the approved brand-board icon. */
export const YAPStudioMark = ({ size = 64, monochrome = false }: Props) => {
  const white = "#FDFDFE";
  const lime = monochrome ? white : "#B6FF38";

  return (
    <Svg width={size} height={size} viewBox="0 0 300 290" fill="none">
      <Path
        d="M33 97 L80 97 L112 143 L153 76 L267 61 L232 83 L180 94 L137 168 L63 225 L91 166 L112 143 Z"
        fill={white}
      />
      <Path
        d="M85 249 L168 114 L265 99 L238 136 L207 145 L177 197 L131 241 Z M176 190 L198 141 L219 133 L207 161 Z"
        fill={lime}
        fillRule="evenodd"
      />
    </Svg>
  );
};
