import React, { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, type Transaction } from "@/lib/api-client";
import { useTheme } from "@/hooks/useTheme";
import { Card, PrimaryButton, ScreenHeader } from "@/components/ui";
import { STATUS_LABELS } from "@/lib/payment-status";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Colors } from "@/lib/theme";

const EXPLANATION: Record<Transaction["status"], string> = {
  pending: "PayNext accepted this payment.",
  under_review:
    "PayNext is checking this payment before it is processed. It is not counted in your total yet.",
  declined: "This payment was declined and no money was sent.",
};

export default function PaymentDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { bg, textPrimary, textSecondary, border } = useTheme();
  const [payment, setPayment] = useState<Transaction | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api.getTransaction(String(id)).then((res) => {
      if (res.success && res.data) setPayment(res.data);
      else setError(res.error?.message ?? "Payment not found.");
    });
  }, [id]);

  const rows: [string, string][] = payment
    ? [
        ["Recipient", payment.recipient],
        ["Date", formatDate(payment.date)],
        ["Description", payment.description],
        ["Category", payment.category ?? "Not categorised"],
        ["Reference", `#${payment.id}`],
      ]
    : [];

  const statusColor =
    payment?.status === "declined"
      ? Colors.errorMid
      : payment?.status === "under_review"
        ? Colors.warning
        : Colors.successMid;

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: bg }}
      edges={["top", "bottom"]}
    >
      <ScreenHeader title="Payment" />
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingTop: 0, gap: 16 }}
      >
        {error ? (
          <Text style={{ color: Colors.errorMid }}>{error}</Text>
        ) : !payment ? (
          <ActivityIndicator color={Colors.primary} />
        ) : (
          <>
            <Card>
              <Text
                style={{ fontSize: 32, fontWeight: "900", color: textPrimary }}
              >
                {formatCurrency(payment.amount)}
              </Text>
              <Text style={{ fontWeight: "700", color: statusColor }}>
                {STATUS_LABELS[payment.status]}
              </Text>
              <Text
                style={{ color: textSecondary, fontSize: 13, lineHeight: 19 }}
              >
                {EXPLANATION[payment.status]}
              </Text>
            </Card>
            <Card>
              {rows.map(([k, v], i) => (
                <View
                  key={k}
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    gap: 12,
                    paddingTop: i === 0 ? 0 : 12,
                    borderTopWidth: i === 0 ? 0 : 1,
                    borderTopColor: border,
                  }}
                >
                  <Text style={{ color: textSecondary }}>{k}</Text>
                  <Text
                    style={{
                      color: textPrimary,
                      fontWeight: "600",
                      flexShrink: 1,
                      textAlign: "right",
                    }}
                  >
                    {v}
                  </Text>
                </View>
              ))}
            </Card>
            <PrimaryButton
              label="Pay again"
              onPress={() =>
                router.push(
                  `/tabs/send?recipient=${encodeURIComponent(payment.recipient)}&amount=${payment.amount}` as never,
                )
              }
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
