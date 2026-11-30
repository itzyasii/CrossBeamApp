import { useCallback, useRef, useState } from "react";
import * as LocalAuthentication from "expo-local-authentication";

export const useBiometrics = () => {
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const authenticating = useRef(false);

  const authenticate = useCallback(
    async (reason: string = "Unlock CrossBeam") => {
      if (authenticating.current) return false;
      authenticating.current = true;
      setIsAuthenticating(true);

      try {
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: reason,
          fallbackLabel: "Use Passcode",
          disableDeviceFallback: false,
        });
        return result.success;
      } catch (error) {
        console.error("[Biometrics] Auth error:", error);
        return false;
      } finally {
        authenticating.current = false;
        setIsAuthenticating(false);
      }
    },
    [],
  );

  return { authenticate, isAuthenticating };
};
