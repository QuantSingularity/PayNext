// Wrappers around the native notification and biometric modules. Both do nothing
// on the web, where neither exists.
import { Platform } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import * as Notifications from "expo-notifications";

const native = Platform.OS === "ios" || Platform.OS === "android";

export const featuresSupported = native;

if (native) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/** Asks for notification permission if needed. True when alerts can be shown. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (!native) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

export async function notifyNow(title: string, body: string): Promise<void> {
  if (!native) return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: null,
    });
  } catch (error) {
    console.error("Could not show notification:", error);
  }
}

export type BiometricAvailability = "ok" | "unsupported" | "not-enrolled";

export async function biometricAvailability(): Promise<BiometricAvailability> {
  if (!native) return "unsupported";
  if (!(await LocalAuthentication.hasHardwareAsync())) return "unsupported";
  if (!(await LocalAuthentication.isEnrolledAsync())) return "not-enrolled";
  return "ok";
}

export async function authenticate(reason: string): Promise<boolean> {
  if (!native) return false;
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: reason,
    cancelLabel: "Cancel",
  });
  return result.success;
}
