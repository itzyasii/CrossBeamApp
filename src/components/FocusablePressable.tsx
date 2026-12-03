import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  GestureResponderEvent,
  Pressable,
  Platform,
  PressableProps,
  StyleSheet,
  ViewStyle,
} from "react-native";
import { reportTvActivity } from "@/utils/tvActivity";
import { useTheme } from "@/hooks/useTheme";
import { useAppStore } from "@/store/appStore";
import { easeOut, MOTION, useMotion } from "@/theme/motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface FocusablePressableProps extends Omit<PressableProps, "onPress"> {
  style?: any;
  focusedStyle?: ViewStyle;
  children: React.ReactNode;
  onPress?: (
    event: GestureResponderEvent,
  ) => void | boolean | Promise<void | boolean>;
  blurOnSuccess?: boolean;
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
  blurOnSuccess,
  ...props
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const { colors } = useTheme();
  const touchSounds = useAppStore((state) => state.touchSounds);
  const { reduceMotion } = useMotion();
  const feedback = useRef(new Animated.Value(1)).current;
  const focusScale = useRef(new Animated.Value(1)).current;
  const pressableRef = useRef<React.ElementRef<typeof Pressable>>(null);

  const baseStyle =
    typeof style === "function" ? style({ pressed: isPressed }) : style;
  const flatBase = StyleSheet.flatten(baseStyle) ?? {};
  const focusBorderWidth = focusedStyle?.borderWidth ?? (Platform.isTV ? 3 : 2);
  const combinedStyle = [
    baseStyle,
    Platform.isTV && {
      borderWidth: Math.max(flatBase.borderWidth ?? 0, focusBorderWidth),
      borderColor: flatBase.borderColor ?? "transparent",
    },
    isFocused &&
      ({
        borderColor: Platform.isTV ? colors.accentLight : colors.accent,
        borderWidth: focusBorderWidth,
        shadowColor: colors.accent,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 10,
        elevation: 5,
        ...focusedStyle,
      }),
  ];
  const baseOpacity = StyleSheet.flatten(combinedStyle)?.opacity ?? 1;
  const scale = useMemo(
    () =>
      Animated.multiply(
        feedback.interpolate({ inputRange: [0.84, 1], outputRange: [0.97, 1] }),
        focusScale,
      ),
    [feedback, focusScale],
  );
  useEffect(() => {
    const target =
      Platform.isTV && isFocused && !disabled && !reduceMotion ? 1.025 : 1;
    if (reduceMotion) {
      focusScale.setValue(target);
      return;
    }
    const animation = Animated.timing(focusScale, {
      toValue: target,
      duration: MOTION.focus,
      easing: easeOut,
      useNativeDriver: true,
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [isFocused, disabled, reduceMotion, focusScale]);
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
      ref={pressableRef}
      accessibilityRole="button"
      {...props}
      android_disableSound={android_disableSound || !touchSounds}
      disabled={disabled}
      onPress={async (event) => {
        if (Platform.isTV) reportTvActivity();
        const result = await onPress?.(event);
        if (blurOnSuccess && result !== false) {
          pressableRef.current?.blur();
        }
      }}
      onPressIn={(event) => {
        updatePress(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        updatePress(false);
        onPressOut?.(event);
      }}
      onFocus={(event) => {
        if (Platform.isTV) reportTvActivity();
        setIsFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setIsFocused(false);
        onBlur?.(event);
      }}
      style={[
        combinedStyle,
        {
          opacity,
          transform: [
            ...(flatBase.transform ?? []),
            ...(reduceMotion ? [] : [{ scale }]),
          ],
        },
      ]}
    >
      {children}
    </AnimatedPressable>
  );
};
