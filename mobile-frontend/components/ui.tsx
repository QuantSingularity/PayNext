// Small building blocks shared by the account screens.
import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "@/hooks/useTheme";
import { Colors } from "@/lib/theme";

export function ScreenHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  const router = useRouter();
  const { surface, border, textPrimary, textSecondary } = useTheme();
  return (
    <View style={styles.header}>
      <TouchableOpacity
        onPress={() => router.back()}
        style={[styles.back, { backgroundColor: surface, borderColor: border }]}
        accessibilityLabel="Go back"
      >
        <Ionicons name="arrow-back" size={20} color={textPrimary} />
      </TouchableOpacity>
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: textPrimary }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function Card({
  children,
  title,
}: {
  children: React.ReactNode;
  title?: string;
}) {
  const { surface, border, textPrimary } = useTheme();
  return (
    <View
      style={[styles.card, { backgroundColor: surface, borderColor: border }]}
    >
      {title ? (
        <Text style={[styles.cardTitle, { color: textPrimary }]}>{title}</Text>
      ) : null}
      {children}
    </View>
  );
}

export function LabeledInput({
  label,
  error,
  hint,
  ...props
}: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  const { inputBg, border, textPrimary, textSecondary } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[styles.label, { color: textPrimary }]}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: inputBg,
            borderColor: error ? Colors.errorMid : border,
          },
        ]}
      >
        <TextInput
          style={[styles.input, { color: textPrimary }]}
          placeholderTextColor={textSecondary}
          autoCapitalize="none"
          {...props}
        />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!error && hint ? (
        <Text style={[styles.hint, { color: textSecondary }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  loading,
  danger,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  danger?: boolean;
}) {
  const colors: [string, string] = danger
    ? [Colors.errorMid, Colors.error]
    : [Colors.primary, Colors.primaryDark];
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={loading}
      activeOpacity={0.85}
      style={[styles.button, loading && { opacity: 0.7 }]}
    >
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.buttonInner}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>{label}</Text>
        )}
      </LinearGradient>
    </TouchableOpacity>
  );
}

export function EmptyState({
  icon,
  title,
  subtitle,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
}) {
  const { textPrimary, textSecondary, isDark } = useTheme();
  return (
    <View style={styles.empty}>
      <View
        style={[
          styles.emptyIcon,
          { backgroundColor: isDark ? Colors.dark.border : "#f1f5f9" },
        ]}
      >
        <Ionicons name={icon} size={28} color={textSecondary} />
      </View>
      <Text style={[styles.cardTitle, { color: textPrimary }]}>{title}</Text>
      <Text style={[styles.subtitle, { color: textSecondary }]}>
        {subtitle}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, padding: 20 },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 22, fontWeight: "800" },
  subtitle: { fontSize: 13, textAlign: "center" },
  card: { borderRadius: 20, borderWidth: 1, padding: 18, gap: 14 },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  label: { fontSize: 13, fontWeight: "600" },
  inputWrap: {
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    height: 50,
    justifyContent: "center",
  },
  input: { fontSize: 15 },
  error: { fontSize: 12, color: Colors.errorMid },
  hint: { fontSize: 12 },
  button: { borderRadius: 16, overflow: "hidden" },
  buttonInner: { height: 50, alignItems: "center", justifyContent: "center" },
  buttonText: { fontSize: 15, fontWeight: "800", color: "#fff" },
  empty: { alignItems: "center", gap: 8, padding: 32 },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
});
