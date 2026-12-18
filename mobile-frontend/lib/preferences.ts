// Settings kept on the device. None of this is secret, so AsyncStorage is enough.
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { TransactionStatus } from "./api-client";

export interface Preferences {
  /** Local notification when a payment's status changes. */
  paymentAlerts: boolean;
  /** Require Face ID or fingerprint when the app opens or returns from the background. */
  biometricLock: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  paymentAlerts: false,
  biometricLock: false,
};

const PREFS_KEY = "paynext_preferences";
const statusKey = (userId: string) => `paynext_payment_statuses_${userId}`;

export async function loadPreferences(): Promise<Preferences> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    return raw
      ? { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) }
      : DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function savePreferences(prefs: Preferences): Promise<void> {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

/** Last payment statuses the app saw, used to spot changes. Null on first use. */
export async function loadStatuses(
  userId: string,
): Promise<Record<string, TransactionStatus> | null> {
  try {
    const raw = await AsyncStorage.getItem(statusKey(userId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function saveStatuses(
  userId: string,
  statuses: Record<string, TransactionStatus>,
): Promise<void> {
  await AsyncStorage.setItem(statusKey(userId), JSON.stringify(statuses));
}
