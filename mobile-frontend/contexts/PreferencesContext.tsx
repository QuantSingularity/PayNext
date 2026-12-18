import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
  type Preferences,
} from "@/lib/preferences";
import {
  authenticate,
  biometricAvailability,
  ensureNotificationPermission,
  featuresSupported,
} from "@/lib/device-features";

interface PreferencesContextType {
  prefs: Preferences;
  ready: boolean;
  /** False on the web, where notifications and biometrics do not exist. */
  supported: boolean;
  /** Returns an error message, or null when the change was applied. */
  setPaymentAlerts: (enabled: boolean) => Promise<string | null>;
  setBiometricLock: (enabled: boolean) => Promise<string | null>;
}

const PreferencesContext = createContext<PreferencesContextType | undefined>(
  undefined,
);

export function PreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadPreferences().then((loaded) => {
      setPrefs(loaded);
      setReady(true);
    });
  }, []);

  const update = useCallback(async (next: Preferences) => {
    setPrefs(next);
    await savePreferences(next);
  }, []);

  const setPaymentAlerts = useCallback(
    async (enabled: boolean) => {
      if (enabled) {
        if (!featuresSupported)
          return "Payment alerts are not available on the web.";
        if (!(await ensureNotificationPermission())) {
          return "Notifications are blocked for PayNext. Allow them in your device settings first.";
        }
      }
      await update({ ...prefs, paymentAlerts: enabled });
      return null;
    },
    [prefs, update],
  );

  const setBiometricLock = useCallback(
    async (enabled: boolean) => {
      const availability = await biometricAvailability();
      if (availability === "unsupported") {
        return "This device has no Face ID or fingerprint sensor.";
      }
      if (availability === "not-enrolled") {
        return "Set up Face ID or a fingerprint in your device settings first.";
      }
      const confirmed = await authenticate(
        enabled
          ? "Confirm to turn on the app lock"
          : "Confirm to turn off the app lock",
      );
      if (!confirmed) return "Authentication was cancelled or failed.";
      await update({ ...prefs, biometricLock: enabled });
      return null;
    },
    [prefs, update],
  );

  return (
    <PreferencesContext.Provider
      value={{
        prefs,
        ready,
        supported: featuresSupported,
        setPaymentAlerts,
        setBiometricLock,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context)
    throw new Error("usePreferences must be used within a PreferencesProvider");
  return context;
}
