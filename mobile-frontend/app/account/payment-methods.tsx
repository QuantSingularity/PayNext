import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, type PaymentMethod } from "@/lib/api-client";
import { useTheme } from "@/hooks/useTheme";
import {
  Card,
  EmptyState,
  LabeledInput,
  PrimaryButton,
  ScreenHeader,
} from "@/components/ui";
import { Colors } from "@/lib/theme";

const TYPES = [
  { value: "CARD", label: "Card" },
  { value: "BANK", label: "Bank account" },
];

export default function PaymentMethodsScreen() {
  const { bg, textPrimary, textSecondary, border, surface } = useTheme();
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState("CARD");
  const [provider, setProvider] = useState("");
  const [last4, setLast4] = useState("");
  const [label, setLabel] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await api.getPaymentMethods();
    if (res.success && res.data) setMethods(res.data);
    else
      Alert.alert(
        "Error",
        res.error?.message ?? "Could not load payment methods.",
      );
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const add = async () => {
    setError(null);
    if (provider.trim().length < 2)
      return setError("Enter the provider, for example Visa or your bank.");
    if (!/^\d{4}$/.test(last4))
      return setError(
        "Enter exactly the last four digits. Never a full number.",
      );
    setSaving(true);
    const res = await api.addPaymentMethod({
      type,
      provider: provider.trim(),
      last4,
      label: label.trim() || `${provider.trim()} ending ${last4}`,
      isDefault: isDefault || methods.length === 0,
    });
    setSaving(false);
    if (res.success) {
      setProvider("");
      setLast4("");
      setLabel("");
      setIsDefault(false);
      load();
    } else {
      setError(res.error?.message ?? "Could not add the payment method.");
    }
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: bg }}
      edges={["top", "bottom"]}
    >
      <ScreenHeader
        title="Payment methods"
        subtitle="Cards and accounts on your profile"
      />
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingTop: 0, gap: 16 }}
        keyboardShouldPersistTaps="handled"
      >
        <Card title="Saved methods">
          {loading ? (
            <ActivityIndicator color={Colors.primary} />
          ) : methods.length === 0 ? (
            <EmptyState
              icon="card-outline"
              title="No payment methods"
              subtitle="Add one below."
            />
          ) : (
            methods.map((m, i) => (
              <View
                key={m.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingTop: i === 0 ? 0 : 12,
                  borderTopWidth: i === 0 ? 0 : 1,
                  borderTopColor: border,
                }}
              >
                <Ionicons
                  name={m.type === "BANK" ? "business-outline" : "card-outline"}
                  size={22}
                  color={Colors.primary}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: textPrimary, fontWeight: "700" }}>
                    {m.label}
                  </Text>
                  <Text style={{ color: textSecondary, fontSize: 12 }}>
                    {m.provider} ending {m.last4}
                  </Text>
                </View>
                {m.isDefault ? (
                  <Text
                    style={{
                      color: Colors.success,
                      fontSize: 12,
                      fontWeight: "700",
                    }}
                  >
                    Default
                  </Text>
                ) : null}
              </View>
            ))
          )}
        </Card>

        <Card title="Add a method">
          <View style={{ flexDirection: "row", gap: 8 }}>
            {TYPES.map((t) => (
              <TouchableOpacity
                key={t.value}
                onPress={() => setType(t.value)}
                style={{
                  flex: 1,
                  alignItems: "center",
                  paddingVertical: 10,
                  borderRadius: 12,
                  borderWidth: 1.5,
                  borderColor: type === t.value ? Colors.primary : border,
                  backgroundColor: type === t.value ? Colors.primary : surface,
                }}
              >
                <Text
                  style={{
                    fontWeight: "700",
                    color: type === t.value ? "#fff" : textSecondary,
                  }}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <LabeledInput
            label="Provider"
            value={provider}
            onChangeText={setProvider}
            placeholder="Visa, Mastercard, your bank"
          />
          <LabeledInput
            label="Last four digits"
            value={last4}
            onChangeText={(v) => setLast4(v.replace(/\D/g, "").slice(0, 4))}
            keyboardType="number-pad"
            placeholder="1234"
            hint="Only the last four digits are stored."
          />
          <LabeledInput
            label="Label (optional)"
            value={label}
            onChangeText={setLabel}
            placeholder="Personal card"
            autoCapitalize="sentences"
          />
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text style={{ color: textPrimary, fontWeight: "600" }}>
              Make default
            </Text>
            <Switch
              value={isDefault}
              onValueChange={setIsDefault}
              trackColor={{ false: border, true: Colors.primary }}
              thumbColor="#fff"
            />
          </View>
          {error ? (
            <Text style={{ color: Colors.errorMid, fontSize: 13 }}>
              {error}
            </Text>
          ) : null}
          <PrimaryButton
            label="Add payment method"
            onPress={add}
            loading={saving}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
