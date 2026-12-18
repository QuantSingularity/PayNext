import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/useTheme";
import { BASE_URL, useMockData } from "@/lib/api-client";

// Describes what the app actually does with data. Public route: reachable from
// the sign-up screen as well as from the profile.
const SECTIONS: { title: string; body: string }[] = [
  {
    title: "What the app sends",
    body: "Your username, password, profile details, payments and payment requests go to the PayNext server. Each request also carries a random device identifier that the server uses for fraud screening.",
  },
  {
    title: "What stays on your phone",
    body: "Your sign-in token and the device identifier are kept in the system keychain or keystore (iOS and Android). Your app settings and the last known payment statuses are kept in app storage. Nothing is shared with advertisers or analytics services.",
  },
  {
    title: "Fraud screening",
    body: "Payments are scored by an automated fraud model before they are processed. A payment can be held for review or declined, and you are told when that happens.",
  },
  {
    title: "Payment methods",
    body: "Only a label, a provider and the last four digits are stored. Never enter a full card number.",
  },
  {
    title: "Alerts and app lock",
    body: "Payment alerts are local notifications created on your phone when a payment's status changes. The app lock uses the Face ID or fingerprint check built into your device; PayNext never receives your biometric data.",
  },
  {
    title: "Your account",
    body: "You can change your password and deactivate your account under Profile > Security. Deactivation disables sign-in; payment records are kept by the server.",
  },
];

export default function PrivacyScreen() {
  const router = useRouter();
  const { bg, surface, textPrimary, textSecondary, border } = useTheme();
  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: bg }]}
      edges={["top", "bottom"]}
    >
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[
            styles.back,
            { backgroundColor: surface, borderColor: border },
          ]}
        >
          <Ionicons name="arrow-back" size={20} color={textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: textPrimary }]}>
          Privacy &amp; data
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        {SECTIONS.map((s) => (
          <View
            key={s.title}
            style={[
              styles.card,
              { backgroundColor: surface, borderColor: border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: textPrimary }]}>
              {s.title}
            </Text>
            <Text style={[styles.cardBody, { color: textSecondary }]}>
              {s.body}
            </Text>
          </View>
        ))}
        <Text style={[styles.footer, { color: textSecondary }]}>
          {useMockData
            ? "Sample-data mode: nothing leaves this device."
            : `Server: ${BASE_URL}`}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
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
  body: { paddingHorizontal: 20, paddingBottom: 32, gap: 12 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 6 },
  cardTitle: { fontSize: 15, fontWeight: "700" },
  cardBody: { fontSize: 13, lineHeight: 19 },
  footer: { fontSize: 12, textAlign: "center", marginTop: 4 },
});
