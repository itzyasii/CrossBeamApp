import React, { createContext, useContext, useEffect, useState } from "react";
import { AccessibilityInfo, Easing } from "react-native";

export const MOTION = {
  pressIn: 90,
  pressOut: 150,
  focus: 150,
  fade: 180,
  layout: 240,
  modalIn: 280,
  modalOut: 200,
  reveal: 190,
  navigate: 280,
  drawerIn: 240,
  drawerOut: 190,
} as const;

export const easeOut = Easing.out(Easing.cubic);
export const easeIn = Easing.in(Easing.cubic);

const MotionContext = createContext({ reduceMotion: false, resolved: true });

export function MotionProvider({ children }: React.PropsWithChildren) {
  const [preference, setPreference] = useState({
    reduceMotion: true,
    resolved: false,
  });

  useEffect(() => {
    let mounted = true;
    let receivedChange = false;
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (reduceMotion) => {
        receivedChange = true;
        setPreference({ reduceMotion, resolved: true });
      },
    );
    const applyInitialPreference = (reduceMotion: boolean) => {
      if (mounted && !receivedChange)
        setPreference({ reduceMotion, resolved: true });
    };
    void AccessibilityInfo.isReduceMotionEnabled().then(
      applyInitialPreference,
      () => applyInitialPreference(false),
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return (
    <MotionContext.Provider value={preference}>
      {children}
    </MotionContext.Provider>
  );
}

export const useMotion = () => useContext(MotionContext);
