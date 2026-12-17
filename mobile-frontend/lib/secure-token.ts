// Storage for the authentication token and a per-install device identifier.
//
// On iOS and Android the values are kept in the platform keychain/keystore via
// expo-secure-store. Browsers have no secure storage, so the web build falls
// back to AsyncStorage (localStorage); that is no better than the web app.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const useSecureStore = Platform.OS === "ios" || Platform.OS === "android";

export async function getSecureItem(key: string): Promise<string | null> {
  return useSecureStore
    ? SecureStore.getItemAsync(key)
    : AsyncStorage.getItem(key);
}

export async function setSecureItem(key: string, value: string): Promise<void> {
  if (useSecureStore) {
    await SecureStore.setItemAsync(key, value);
  } else {
    await AsyncStorage.setItem(key, value);
  }
}

export async function removeSecureItem(key: string): Promise<void> {
  if (useSecureStore) {
    await SecureStore.deleteItemAsync(key);
  } else {
    await AsyncStorage.removeItem(key);
  }
}

const DEVICE_KEY = "device_id";

/** Random identifier for this installation, sent as X-Device-Id. Not a secret. */
export async function getDeviceId(): Promise<string> {
  try {
    const existing = await getSecureItem(DEVICE_KEY);
    if (existing) {
      return existing;
    }
    const id = `m-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 12)}`;
    await setSecureItem(DEVICE_KEY, id);
    return id;
  } catch {
    return "unknown-device";
  }
}
