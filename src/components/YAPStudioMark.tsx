import React from "react";
import Svg, { Path } from "react-native-svg";

type Props = {
  size?: number;
  monochrome?: boolean;
};

/**
 * Compact abstract YAP Studio monogram.
 * The branching upper form suggests the Y/A structure; the lime
 * lower-right stroke creates a forward-moving P-inspired counterform.
 */
export const YAPStudioMark = ({ size = 64, monochrome = false }: Props) => {
  const primary = monochrome ? "#FDFDFE" : "#FDFDFE";
  const accent = monochrome ? "#FDFDFE" : "#B6FF38";

  return (
    <Svg width={size} height={size} viewBox="0 0 88 88" fill="none">
      <Path
        d="M8 13H29L43 28L57 13H80L48 47L36 36L25 47H4L31 20L25 13H8Z"
        fill={primary}
      />
      <Path
        d="M43 44L65 22H83L73 33H67L49 51L39 77H19L31 51L43 44Z"
        fill={accent}
      />
      <Path
        d="M53 49L68 34H80L72 43H67L57 53H48L53 49Z"
        fill={accent}
        opacity={0.92}
      />
    </Svg>
  );
};
