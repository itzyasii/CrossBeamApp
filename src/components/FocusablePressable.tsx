import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  PressableProps,
  StyleSheet,
  ViewStyle,
} from "react-native";
import { useTheme } from "@/hooks/useTheme";
import { useAppStore } from "@/store/appStore";
import { easeOut, MOTION, useMotion } from "@/theme/motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface FocusablePressableProps extends PressableProps {
  style?: any;
  focusedStyle?: ViewStyle;
  children: React.ReactNode;
}

export const FocusablePressable: React.FC<FocusablePressableProps> = ({
  children,
  style,
  focusedStyle,
  onPress,
  onPressIn,
  onPressOut,
  onFocus,
  onBlur,
  disabled,
  android_disableSound,
  ...props
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const { colors } = useTheme();
  const touchSounds = useAppStore((state) => state.touchSounds);
  const { reduceMotion } = useMotion();
  const feedback = useRef(new Animated.Value(1)).current;

  const combinedStyle = [
    typeof style === "function" ? style({ pressed: isPressed }) : style,
    isFocused &&
      (focusedStyle || {
        borderColor: colors.accent,
        borderWidth: 2,
        shadowColor: colors.accent,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 10,
        elevation: 5,
      }),
  ];
  const baseOpacity = StyleSheet.flatten(combinedStyle)?.opacity ?? 1;
  const opacity = useMemo(
    () => Animated.multiply(feedback, baseOpacity),
    [feedback, baseOpacity],
  );

  useEffect(() => {
    if (disabled) {
      setIsPressed(false);
      feedback.setValue(1);
    }
  }, [disabled, feedback]);

  const updatePress = (pressed: boolean) => {
    setIsPressed(pressed);
    const toValue = pressed ? 0.84 : 1;
    if (reduceMotion) {
      feedback.setValue(toValue);
      return;
    }
    Animated.timing(feedback, {
      toValue,
      duration: pressed ? MOTION.pressIn : MOTION.pressOut,
      easing: easeOut,
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...props}
      android_disableSound={android_disableSound || !touchSounds}
      disabled={disabled}
      onPress={onPress}
      onPressIn={(event) => {
        updatePress(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        updatePress(false);
        onPressOut?.(event);
      }}
      onFocus={(event) => {
        setIsFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setIsFocused(false);
        onBlur?.(event);
      }}
      style={[combinedStyle, { opacity }]}
    >
      {children}
    </AnimatedPressable>
  );
};
