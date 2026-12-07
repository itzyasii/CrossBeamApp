import React from "react";
import Svg, { Path } from "react-native-svg";

type Props = { size?: number; monochrome?: boolean };

/** YAP Studio app-icon monogram: the sharp white Y and electric-lime P. */
export const YAPStudioMark = ({ size = 64, monochrome = false }: Props) => {
  const white = "#FDFDFE";
  const lime = monochrome ? white : "#B6FF38";

  return (
    <Svg width={size} height={size} viewBox="0 0 220 180" fill="none">
      <Path
        d="M14 43 L55 43 L83 72 L112 29 L202 12 L169 39 L132 47 L104 94 L57 139 L78 94 L97 69 L79 69 L55 94 L24 125 L48 77 Z"
        fill={white}
      />
      <Path
        d="M58 143 L101 76 L143 49 L207 31 L181 68 L150 78 L130 105 L101 127 L83 151 Z"
        fill={lime}
      />
      <Path d="M116 111 L145 77 L174 68 L158 94 L140 101 L129 116 Z" fill="#181C1D" />
    </Svg>
  );
};
