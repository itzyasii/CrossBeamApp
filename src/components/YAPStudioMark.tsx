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
        d="M266 74 L156 79 L112 136 L80 97 L33 97 L93 166 L63 223 L103 199 L171 104 L236 88 Z"
        fill={white}
      />
      <Path
        d="M263 99 L222 105 L178 115 L85 247 L129 236 L164 181 L196 136 L215 131 L218 132 L204 154 L180 183 L181 187 L218 176 Z"
        fill={lime}
      />
    </Svg>
  );
};
