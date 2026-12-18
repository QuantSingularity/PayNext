import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  useColorScheme,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { api, type Transaction } from "@/lib/api-client";
import { parsePaymentLink } from "@/lib/payment-link";
import { STATUS_LABELS, summarize } from "@/lib/payment-status";
import { formatDate, formatCurrency } from "@/lib/utils";
import { Colors, Shadow } from "@/lib/theme";
import QrScannerScreen from "@/components/QrScanner";

export default function HomeScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const [balance, setBalance] = useState<number | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const bg = isDark ? Colors.dark.background : Colors.background;
  const surface = isDark ? Colors.dark.surface : Colors.surface;
  const textPrimary = isDark ? Colors.dark.textPrimary : Colors.textPrimary;
  const textSecondary = isDark
    ? Colors.dark.textSecondary
    : Colors.textSecondary;
  const border = isDark ? Colors.dark.border : Colors.border;

  const loadData = async () => {
    try {
      const [balRes, txRes] = await Promise.all([
        api.getBalance(),
        api.getTransactions(200),
      ]);
      if (balRes.success && balRes.data) {
        setBalance(balRes.data.balance);
      }
      if (txRes.success && txRes.data) {
        setTransactions(txRes.data);
      }
      if (!balRes.success || !txRes.success) {
        Alert.alert(
          "Error",
          balRes.error?.message ??
            txRes.error?.message ??
            "Could not load your data.",
        );
      }
    } catch (err) {
      console.error("Dashboard load error:", err);
      Alert.alert(
        "Error",
        "Failed to load dashboard data. Pull down to retry.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Reload whenever the tab is shown, so a payment just sent appears at once.
  useFocusEffect(
    useCallback(() => {
      loadData();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleScanSuccess = (data: string) => {
    setScannerOpen(false);
    const link = parsePaymentLink(data);
    if (!link) {
      Alert.alert("Invalid QR Code", "The QR code format is not recognised.");
      return;
    }
    const query = [`recipient=${encodeURIComponent(link.recipient)}`];
    if (link.amount !== undefined) query.push(`amount=${link.amount}`);
    if (link.memo) query.push(`memo=${encodeURIComponent(link.memo)}`);
    router.push(`/tabs/send?${query.join("&")}` as never);
  };

  const summary = summarize(transactions);
  const recent = transactions.slice(0, 5);

  const QuickAction = ({
    icon,
    label,
    color,
    bgColor,
    onPress,
  }: {
    icon: string;
    label: string;
    color: string;
    bgColor: string;
    onPress: () => void;
  }) => (
    <TouchableOpacity
      style={[
        styles.quickAction,
        { backgroundColor: surface, borderColor: border },
      ]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.quickActionIcon, { backgroundColor: bgColor }]}>
        <Ionicons name={icon as any} size={22} color={color} />
      </View>
      <Text style={[styles.quickActionLabel, { color: textSecondary }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: bg }]}
      edges={["top"]}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Colors.primary]}
            tintColor={Colors.primary}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.headerGreeting, { color: textSecondary }]}>
              {user ? `Welcome back, ${user.name.split(" ")[0]}` : "Good day"}
            </Text>
            <Text style={[styles.headerTitle, { color: textPrimary }]}>
              PayNext
            </Text>
          </View>
          <TouchableOpacity
            style={[
              styles.notifBtn,
              { backgroundColor: surface, borderColor: border },
            ]}
            onPress={() => router.push("/tabs/transactions")}
            activeOpacity={0.7}
            accessibilityLabel="Payments under review"
          >
            <Ionicons
              name="notifications-outline"
              size={20}
              color={textSecondary}
            />
            {summary.heldForReview > 0 && <View style={styles.notifDot} />}
          </TouchableOpacity>
        </View>

        {/* Balance Card */}
        <LinearGradient
          colors={[Colors.primary, Colors.primaryDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.balanceCard}
        >
          {/* Decorative circles */}
          <View style={styles.decorCircle1} />
          <View style={styles.decorCircle2} />

          <Text style={styles.balanceLabel}>Total Sent</Text>
          {loading ? (
            <ActivityIndicator
              color="rgba(255,255,255,0.8)"
              size="large"
              style={{ marginVertical: 8 }}
            />
          ) : (
            <Text style={styles.balanceAmount}>
              {balance !== null ? formatCurrency(balance) : "-"}
            </Text>
          )}
          <Text style={styles.balanceSub}>USD • accepted payments</Text>

          <View style={styles.balanceStats}>
            <View style={styles.balanceStat}>
              <Ionicons
                name="calendar-outline"
                size={16}
                color="rgba(255,255,255,0.7)"
              />
              <Text style={styles.balanceStatLabel}>This month</Text>
              <Text style={styles.balanceStatValue}>
                {formatCurrency(summary.monthSpending)}
              </Text>
            </View>
            <View style={styles.balanceStatDivider} />
            <View style={styles.balanceStat}>
              <Ionicons
                name="time-outline"
                size={16}
                color="rgba(255,255,255,0.7)"
              />
              <Text style={styles.balanceStatLabel}>Under review</Text>
              <Text style={styles.balanceStatValue}>
                {summary.heldForReview}
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* Quick Actions */}
        <Text style={[styles.sectionTitle, { color: textPrimary }]}>
          Quick Actions
        </Text>
        <View style={styles.quickActions}>
          <QuickAction
            icon="send"
            label="Send"
            color={Colors.primary}
            bgColor={isDark ? "rgba(25,118,210,0.2)" : "#e3f2fd"}
            onPress={() => router.push("/tabs/send")}
          />
          <QuickAction
            icon="arrow-down-circle"
            label="Request"
            color={Colors.success}
            bgColor={isDark ? "rgba(46,125,50,0.2)" : "#e8f5e9"}
            onPress={() => router.push("/tabs/request")}
          />
          <QuickAction
            icon="qr-code"
            label="Scan QR"
            color="#7c3aed"
            bgColor={isDark ? "rgba(124,58,237,0.2)" : "#f3e8ff"}
            onPress={() => setScannerOpen(true)}
          />
          <QuickAction
            icon="list"
            label="History"
            color={Colors.warning}
            bgColor={isDark ? "rgba(245,124,0,0.2)" : "#fff3e0"}
            onPress={() => router.push("/tabs/transactions")}
          />
        </View>

        {/* Recent Activity */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: textPrimary }]}>
            Recent Activity
          </Text>
          <TouchableOpacity onPress={() => router.push("/tabs/transactions")}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: surface, borderColor: border },
          ]}
        >
          {loading ? (
            [0, 1, 2].map((i) => (
              <View key={i} style={styles.txSkeleton}>
                <View
                  style={[styles.txSkeletonIcon, { backgroundColor: border }]}
                />
                <View style={{ flex: 1, gap: 6 }}>
                  <View
                    style={[
                      styles.txSkeletonLine,
                      { backgroundColor: border, width: "60%" },
                    ]}
                  />
                  <View
                    style={[
                      styles.txSkeletonLine,
                      { backgroundColor: border, width: "40%" },
                    ]}
                  />
                </View>
                <View
                  style={[
                    styles.txSkeletonLine,
                    { backgroundColor: border, width: 60 },
                  ]}
                />
              </View>
            ))
          ) : recent.length === 0 ? (
            <View style={styles.emptyState}>
              <View
                style={[
                  styles.emptyIcon,
                  { backgroundColor: isDark ? Colors.dark.border : "#f1f5f9" },
                ]}
              >
                <Ionicons
                  name="receipt-outline"
                  size={28}
                  color={textSecondary}
                />
              </View>
              <Text style={[styles.emptyTitle, { color: textPrimary }]}>
                No transactions yet
              </Text>
              <Text style={[styles.emptySubtitle, { color: textSecondary }]}>
                Your activity will appear here
              </Text>
            </View>
          ) : (
            recent.map((tx, idx) => (
              <View key={tx.id}>
                <TouchableOpacity
                  style={styles.txRow}
                  activeOpacity={0.7}
                  onPress={() =>
                    router.push(`/account/payment?id=${tx.id}` as never)
                  }
                >
                  <View
                    style={[
                      styles.txIcon,
                      {
                        backgroundColor: isDark
                          ? "rgba(239,68,68,0.15)"
                          : "#fef2f2",
                      },
                    ]}
                  >
                    <Ionicons
                      name="arrow-up"
                      size={18}
                      color={Colors.errorMid}
                    />
                  </View>
                  <View style={styles.txInfo}>
                    <Text
                      style={[styles.txDesc, { color: textPrimary }]}
                      numberOfLines={1}
                    >
                      {tx.recipient}
                      {tx.description !== "Payment"
                        ? ` · ${tx.description}`
                        : ""}
                    </Text>
                    <Text style={[styles.txDate, { color: textSecondary }]}>
                      {formatDate(tx.date)}
                      <Text
                        style={
                          tx.status === "pending"
                            ? styles.statusCompleted
                            : styles.statusPending
                        }
                      >
                        {" "}
                        {STATUS_LABELS[tx.status].toLowerCase()}
                      </Text>
                    </Text>
                  </View>
                  <Text style={[styles.txAmount, { color: Colors.errorMid }]}>
                    -{formatCurrency(tx.amount)}
                  </Text>
                </TouchableOpacity>
                {idx < recent.length - 1 && (
                  <View style={[styles.divider, { backgroundColor: border }]} />
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* QR Scanner Modal */}
      <Modal
        visible={scannerOpen}
        animationType="slide"
        onRequestClose={() => setScannerOpen(false)}
      >
        <QrScannerScreen
          onScanSuccess={handleScanSuccess}
          onClose={() => setScannerOpen(false)}
        />
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 32 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  headerGreeting: { fontSize: 13, fontWeight: "500", marginBottom: 2 },
  headerTitle: { fontSize: 24, fontWeight: "800", letterSpacing: -0.5 },
  notifBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    position: "relative",
  },
  notifDot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
    borderWidth: 1.5,
    borderColor: "#fff",
  },

  // Balance Card
  balanceCard: {
    borderRadius: 24,
    padding: 24,
    marginBottom: 24,
    overflow: "hidden",
    ...Shadow.lg,
  },
  decorCircle1: {
    position: "absolute",
    top: -30,
    right: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  decorCircle2: {
    position: "absolute",
    bottom: -40,
    left: -40,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  balanceLabel: {
    fontSize: 13,
    color: "rgba(255,255,255,0.7)",
    marginBottom: 8,
  },
  balanceAmount: {
    fontSize: 44,
    fontWeight: "800",
    color: "#fff",
    letterSpacing: -1,
    marginBottom: 4,
  },
  balanceSub: {
    fontSize: 12,
    color: "rgba(255,255,255,0.5)",
    marginBottom: 20,
  },
  balanceStats: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.15)",
  },
  balanceStat: { flex: 1, alignItems: "center", gap: 4 },
  balanceStatDivider: {
    width: 1,
    height: 36,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  balanceStatLabel: {
    fontSize: 11,
    color: "rgba(255,255,255,0.6)",
    marginTop: 2,
  },
  balanceStatValue: { fontSize: 14, fontWeight: "700", color: "#fff" },

  // Quick Actions
  sectionTitle: { fontSize: 16, fontWeight: "700", marginBottom: 12 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  seeAll: { fontSize: 13, color: Colors.primary, fontWeight: "600" },
  quickActions: { flexDirection: "row", gap: 10, marginBottom: 24 },
  quickAction: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 6,
    ...Shadow.sm,
  },
  quickActionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  quickActionLabel: { fontSize: 11, fontWeight: "600" },

  // Card
  card: { borderRadius: 20, borderWidth: 1, overflow: "hidden", ...Shadow.sm },

  // Transaction rows
  txRow: { flexDirection: "row", alignItems: "center", padding: 16, gap: 12 },
  txIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  txInfo: { flex: 1, minWidth: 0 },
  txDesc: { fontSize: 14, fontWeight: "600", marginBottom: 3 },
  txDate: { fontSize: 12 },
  txAmount: { fontSize: 14, fontWeight: "700", flexShrink: 0 },
  divider: { height: 1, marginLeft: 68 },
  statusCompleted: { color: Colors.success, fontSize: 11 },
  statusPending: { color: Colors.warning, fontSize: 11 },

  // Skeleton
  txSkeleton: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
  },
  txSkeletonIcon: { width: 40, height: 40, borderRadius: 12 },
  txSkeletonLine: { height: 12, borderRadius: 6 },

  // Empty state
  emptyState: { alignItems: "center", paddingVertical: 32, gap: 8 },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 15, fontWeight: "600" },
  emptySubtitle: { fontSize: 13 },
});
