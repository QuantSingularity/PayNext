import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AppState,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { usePreferences } from "@/contexts/PreferencesContext";
import { useAuth } from "@/contexts/AuthContext";
import { authenticate } from "@/lib/device-features";
import { Colors } from "@/lib/theme";

// How long the app can be in the background before it asks again.
const RELOCK_AFTER_MS = 30000;

/**
 * Hides its children behind Face ID or fingerprint when the app lock is on:
 * when the app opens and after it has been in the background for a while.
 */
export default function AppLock({ children }: { children: React.ReactNode }) {
  const { prefs, ready } = usePreferences();
  const { logout, isAuthenticated, isLoading } = useAuth();
  const [locked, setLocked] = useState(true);
  const [failed, setFailed] = useState(false);
  const leftAt = useRef<number | null>(null);
  const busy = useRef(false);

  const unlock = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const success = await authenticate("Unlock PayNext");
    busy.current = false;
    setFailed(!success);
    if (success) setLocked(false);
  }, []);

  // Lock again when the app returns after a while in the background.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background" || state === "inactive") {
        if (leftAt.current === null) leftAt.current = Date.now();
      } else if (state === "active") {
        const away = leftAt.current === null ? 0 : Date.now() - leftAt.current;
        leftAt.current = null;
        if (away > RELOCK_AFTER_MS) setLocked(true);
      }
    });
    return () => subscription.remove();
  }, []);

  // Signing in with a password counts as unlocking; a restored session does not.
  useEffect(() => {
    if (!isLoading && !isAuthenticated) setLocked(false);
  }, [isLoading, isAuthenticated]);

  const mustLock = ready && isAuthenticated && prefs.biometricLock && locked;

  useEffect(() => {
    if (mustLock) unlock();
  }, [mustLock, unlock]);

  if (!ready) return null;
  if (!isAuthenticated || !prefs.biometricLock || !locked)
    return <>{children}</>;

  return (
    <View style={styles.container}>
      <Ionicons name="lock-closed" size={48} color="#fff" />
      <Text style={styles.title}>PayNext is locked</Text>
      <Text style={styles.subtitle}>
        {failed
          ? "Authentication failed. Try again."
          : "Use Face ID or your fingerprint to continue."}
      </Text>
      <TouchableOpacity
        style={styles.primary}
        onPress={unlock}
        activeOpacity={0.85}
      >
        <Text style={styles.primaryText}>Unlock</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={logout} activeOpacity={0.7}>
        <Text style={styles.link}>Sign out instead</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    padding: 32,
    backgroundColor: Colors.primaryDark,
  },
  title: { fontSize: 22, fontWeight: "800", color: "#fff" },
  subtitle: {
    fontSize: 14,
    color: "rgba(255,255,255,0.8)",
    textAlign: "center",
  },
  primary: {
    marginTop: 8,
    paddingHorizontal: 36,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "#fff",
  },
  primaryText: { fontSize: 16, fontWeight: "800", color: Colors.primaryDark },
  link: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: "600",
    color: "rgba(255,255,255,0.85)",
  },
});
