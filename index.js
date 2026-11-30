import { registerRootComponent } from "expo";
import { SafeAreaProvider } from "react-native-safe-area-context";
import React, { useCallback, useState } from "react";
import { Platform, View } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import App from "./App";
import { AppLaunchSplash } from "./src/components/AppLaunchSplash";
import { MotionProvider } from "./src/theme/motion";

// Keep the native launch screen in place until the animated splash has loaded
// and painted its first frame. Calling this outside React avoids a one-frame
// gap while the root component is being created.
void SplashScreen.preventAutoHideAsync().catch(() => {
  // Development fast-refresh can call this after the splash is already held.
});

function Root() {
  const [showLaunchSplash, setShowLaunchSplash] = useState(!Platform.isTV);
  const [playLaunchSplash, setPlayLaunchSplash] = useState(false);

  const revealLaunchSplash = useCallback(async () => {
    try {
      await SplashScreen.hideAsync();
    } finally {
      setPlayLaunchSplash(true);
    }
  }, []);

  const finishLaunchSplash = useCallback(() => {
    setShowLaunchSplash(false);
  }, []);

  return (
    <MotionProvider>
      <SafeAreaProvider>
        <View
          style={{ flex: 1, backgroundColor: "#0A0A0F" }}
          onLayout={
            Platform.isTV
              ? () => {
                  void SplashScreen.hideAsync().catch(() => {});
                }
              : undefined
          }
        >
          <App />
          {showLaunchSplash && (
            <AppLaunchSplash
              shouldStart={playLaunchSplash}
              onReady={revealLaunchSplash}
              onFinish={finishLaunchSplash}
            />
          )}
        </View>
      </SafeAreaProvider>
    </MotionProvider>
  );
}

registerRootComponent(Root);
