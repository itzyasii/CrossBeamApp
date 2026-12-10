import { registerRootComponent } from "expo";
import { SafeAreaProvider } from "react-native-safe-area-context";
import React, { useCallback, useState } from "react";
import { Platform, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import App from "./App";
import { AppLaunchSplash } from "./src/components/AppLaunchSplash";
import { LanguageProvider } from "./src/i18n/useLanguage";
import { MotionProvider } from "./src/theme/motion";

// Keep the native launch screen in place until the animated splash has loaded
// and painted its first frame. Calling this outside React avoids a one-frame
// gap while the root component is being created.
void SplashScreen.preventAutoHideAsync().catch(() => {
  // Development fast-refresh can call this after the splash is already held.
});

function Root() {
  const [showLaunchSplash, setShowLaunchSplash] = useState(true);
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
    <LanguageProvider>
      <MotionProvider>
        <SafeAreaProvider>
          <View style={{ flex: 1, backgroundColor: "#0A0A0F" }}>
            <App launchSplashVisible={showLaunchSplash} />
            {!Platform.isTV && showLaunchSplash && <StatusBar hidden />}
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
    </LanguageProvider>
  );
}

registerRootComponent(Root);
