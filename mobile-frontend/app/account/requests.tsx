import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Share,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, type PaymentRequestRecord } from "@/lib/api-client";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/hooks/useTheme";
import { Card, EmptyState, ScreenHeader } from "@/components/ui";
import { buildPaymentLink } from "@/lib/payment-link";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Colors } from "@/lib/theme";

export default function RequestsScreen() {
  const { user } = useAuth();
  const { bg, textPrimary, textSecondary, border } = useTheme();
  const [requests, setRequests] = useState<PaymentRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const res = await api.getPaymentRequests();
    if (res.success && res.data) setRequests(res.data);
    else
      Alert.alert(
        "Error",
        res.error?.message ?? "Could not load your requests.",
      );
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const share = async (r: PaymentRequestRecord) => {
    const link = buildPaymentLink({
      recipient: user?.username ?? "",
      amount: r.amount,
      memo: r.description || undefined,
      ref: r.id,
    });
    await Share.share({
      title: "PayNext payment request",
      message: `Please pay me ${formatCurrency(r.amount)}${r.description ? ` for ${r.description}` : ""}.\n\n${link}`,
    });
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: bg }}
      edges={["top", "bottom"]}
    >
      <ScreenHeader
        title="My requests"
        subtitle="Payment requests you created"
      />
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingTop: 0 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            colors={[Colors.primary]}
            tintColor={Colors.primary}
          />
        }
      >
        <Card>
          {loading ? (
            <ActivityIndicator color={Colors.primary} />
          ) : requests.length === 0 ? (
            <EmptyState
              icon="arrow-down-circle-outline"
              title="No requests yet"
              subtitle="Create one from the Request tab."
            />
          ) : (
            requests.map((r, i) => (
              <View
                key={r.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingTop: i === 0 ? 0 : 12,
                  borderTopWidth: i === 0 ? 0 : 1,
                  borderTopColor: border,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: textPrimary, fontWeight: "700" }}>
                    {formatCurrency(r.amount)}
                  </Text>
                  <Text
                    style={{ color: textSecondary, fontSize: 12 }}
                    numberOfLines={1}
                  >
                    {r.description || "No memo"}
                    {r.payer ? ` · from ${r.payer}` : ""}
                  </Text>
                  <Text style={{ color: textSecondary, fontSize: 12 }}>
                    {formatDate(r.createdAt)} · {r.status.toLowerCase()}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => share(r)}
                  accessibilityLabel="Share request"
                  style={{ padding: 8 }}
                >
                  <Ionicons
                    name="share-outline"
                    size={20}
                    color={Colors.primary}
                  />
                </TouchableOpacity>
              </View>
            ))
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
