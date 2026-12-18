import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/hooks/useTheme";
import {
  Card,
  LabeledInput,
  PrimaryButton,
  ScreenHeader,
} from "@/components/ui";
import { isValidPassword, PASSWORD_HINT } from "@/lib/validation";
import { Colors } from "@/lib/theme";

export default function SecurityScreen() {
  const { changePassword, deactivateAccount } = useAuth();
  const router = useRouter();
  const { bg, textSecondary } = useTheme();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deactivating, setDeactivating] = useState(false);

  const submit = async () => {
    setError(null);
    if (!current) return setError("Enter your current password.");
    if (!isValidPassword(next))
      return setError(`New password: ${PASSWORD_HINT}.`);
    if (next !== confirm) return setError("The new passwords do not match.");
    if (next === current)
      return setError("Choose a password you have not used just now.");
    setSaving(true);
    const result = await changePassword(current, next);
    setSaving(false);
    if (result.ok) {
      setCurrent("");
      setNext("");
      setConfirm("");
      Alert.alert(
        "Password changed",
        "Use your new password next time you sign in.",
      );
    } else {
      setError(result.error ?? "Could not change the password.");
    }
  };

  const confirmDeactivate = () =>
    Alert.alert(
      "Deactivate account?",
      "You will be signed out and will no longer be able to sign in. This cannot be undone from the app.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Deactivate",
          style: "destructive",
          onPress: async () => {
            setDeactivating(true);
            const result = await deactivateAccount();
            setDeactivating(false);
            if (result.ok) router.replace("/auth/login");
            else
              Alert.alert(
                "Error",
                result.error ?? "Could not deactivate the account.",
              );
          },
        },
      ],
    );

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: bg }}
      edges={["top", "bottom"]}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScreenHeader title="Security" subtitle="Password and account" />
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingTop: 0, gap: 16 }}
          keyboardShouldPersistTaps="handled"
        >
          <Card title="Change password">
            <LabeledInput
              label="Current password"
              value={current}
              onChangeText={setCurrent}
              secureTextEntry
              autoComplete="current-password"
            />
            <LabeledInput
              label="New password"
              value={next}
              onChangeText={setNext}
              secureTextEntry
              autoComplete="new-password"
              hint={PASSWORD_HINT}
            />
            <LabeledInput
              label="Confirm new password"
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry
              autoComplete="new-password"
            />
            {error ? (
              <Text style={{ color: Colors.errorMid, fontSize: 13 }}>
                {error}
              </Text>
            ) : null}
            <PrimaryButton
              label="Change password"
              onPress={submit}
              loading={saving}
            />
          </Card>
          <Card title="Deactivate account">
            <Text
              style={{ color: textSecondary, fontSize: 13, lineHeight: 19 }}
            >
              Deactivating disables sign-in for this account. Payment records
              stay with the server.
            </Text>
            <PrimaryButton
              label="Deactivate my account"
              onPress={confirmDeactivate}
              loading={deactivating}
              danger
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
