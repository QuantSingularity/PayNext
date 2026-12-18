import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  useColorScheme,
  Modal,
  Switch,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useFocusEffect, useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { usePreferences } from "@/contexts/PreferencesContext";
import { api, type Transaction } from "@/lib/api-client";
import { summarize } from "@/lib/payment-status";
import { isValidEmail, isValidPhone } from "@/lib/validation";
import { formatCurrency, getInitials } from "@/lib/utils";
import { Colors, Shadow } from "@/lib/theme";

const profileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters."),
  email: z.string().trim().refine(isValidEmail, "Please enter a valid email."),
  phone: z
    .string()
    .optional()
    .refine(
      (v) => !v || isValidPhone(v),
      "Use international format, for example +15550142.",
    ),
  address: z.string().max(200, "At most 200 characters.").optional(),
  city: z.string().max(50, "At most 50 characters.").optional(),
  postalCode: z.string().max(20, "At most 20 characters.").optional(),
  country: z.string().max(50, "At most 50 characters.").optional(),
});

const PROFILE_FIELDS = [
  {
    name: "name",
    label: "Name",
    keyboard: "default",
    capitalize: "words",
    placeholder: "",
    optional: false,
  },
  {
    name: "email",
    label: "Email",
    keyboard: "email-address",
    capitalize: "none",
    placeholder: "",
    optional: false,
  },
  {
    name: "phone",
    label: "Phone",
    keyboard: "phone-pad",
    capitalize: "none",
    placeholder: "+15550142",
    optional: true,
  },
  {
    name: "address",
    label: "Address",
    keyboard: "default",
    capitalize: "words",
    placeholder: "",
    optional: true,
  },
  {
    name: "city",
    label: "City",
    keyboard: "default",
    capitalize: "words",
    placeholder: "",
    optional: true,
  },
  {
    name: "postalCode",
    label: "Postal code",
    keyboard: "default",
    capitalize: "characters",
    placeholder: "",
    optional: true,
  },
  {
    name: "country",
    label: "Country",
    keyboard: "default",
    capitalize: "words",
    placeholder: "",
    optional: true,
  },
] as const;
type ProfileForm = z.infer<typeof profileSchema>;

export default function ProfileScreen() {
  const { user, logout, updateProfile, isLoading } = useAuth();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const [editOpen, setEditOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { prefs, supported, setPaymentAlerts, setBiometricLock } =
    usePreferences();
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  useFocusEffect(
    useCallback(() => {
      api.getTransactions(500).then((res) => {
        if (res.success && res.data) setTransactions(res.data);
      });
    }, []),
  );
  const summary = useMemo(() => summarize(transactions), [transactions]);

  const changePreference = async (change: () => Promise<string | null>) => {
    const error = await change();
    if (error) Alert.alert("Could not change setting", error);
  };

  const bg = isDark ? Colors.dark.background : Colors.background;
  const surface = isDark ? Colors.dark.surface : Colors.surface;
  const textPrimary = isDark ? Colors.dark.textPrimary : Colors.textPrimary;
  const textSecondary = isDark
    ? Colors.dark.textSecondary
    : Colors.textSecondary;
  const border = isDark ? Colors.dark.border : Colors.border;
  const inputBg = isDark ? "rgba(255,255,255,0.05)" : "#f8fafc";

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || "",
      email: user?.email || "",
      phone: user?.phone || "",
      address: user?.address || "",
      city: user?.city || "",
      postalCode: user?.postalCode || "",
      country: user?.country || "",
    },
  });

  useEffect(() => {
    if (user)
      reset({
        name: user.name,
        email: user.email,
        phone: user.phone || "",
        address: user.address || "",
        city: user.city || "",
        postalCode: user.postalCode || "",
        country: user.country || "",
      });
  }, [user, reset]);

  const onProfileSubmit = async (values: ProfileForm) => {
    setIsSubmitting(true);
    const result = await updateProfile(values);
    setIsSubmitting(false);
    if (result.ok) {
      Alert.alert("Success", "Profile updated successfully!");
      setEditOpen(false);
    } else {
      Alert.alert("Error", result.error ?? "Failed to update profile.");
    }
  };

  const handleLogout = () => {
    Alert.alert(
      "Log Out",
      "Are you sure you want to log out of your account?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log Out",
          style: "destructive",
          onPress: async () => {
            await logout();
            router.replace("/auth/login");
          },
        },
      ],
    );
  };

  if (isLoading || !user) {
    return (
      <SafeAreaView
        style={[styles.safe, { backgroundColor: bg }]}
        edges={["top"]}
      >
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const menuSections = [
    {
      title: "Account",
      items: [
        {
          icon: "person-outline" as const,
          label: "Edit Profile",
          sub: "Name, contact details and address",
          iconBg: isDark ? "rgba(25,118,210,0.2)" : "#e3f2fd",
          iconColor: Colors.primary,
          onPress: () => setEditOpen(true),
          rightElement: null,
        },
        {
          icon: "card-outline" as const,
          label: "Payment Methods",
          sub: "Cards and accounts on your profile",
          iconBg: isDark ? "rgba(124,58,237,0.2)" : "#f3e8ff",
          iconColor: "#7c3aed",
          onPress: () => router.push("/account/payment-methods" as never),
          rightElement: null,
        },
        {
          icon: "arrow-down-circle-outline" as const,
          label: "My Requests",
          sub: "Payment requests you created",
          iconBg: isDark ? "rgba(46,125,50,0.2)" : "#e8f5e9",
          iconColor: Colors.success,
          onPress: () => router.push("/account/requests" as never),
          rightElement: null,
        },
        {
          icon: "document-text-outline" as const,
          label: "Transaction History",
          sub: "Search, filter and export",
          iconBg: isDark ? "rgba(245,124,0,0.2)" : "#fff3e0",
          iconColor: Colors.warning,
          onPress: () => router.push("/tabs/transactions"),
          rightElement: null,
        },
      ],
    },
    {
      title: "Preferences",
      items: [
        {
          icon: "notifications-outline" as const,
          label: "Payment Alerts",
          sub: supported
            ? "Notify me when a payment is approved or declined"
            : "Not available on the web",
          iconBg: isDark ? "rgba(245,124,0,0.2)" : "#fff3e0",
          iconColor: Colors.warning,
          onPress: () =>
            changePreference(() => setPaymentAlerts(!prefs.paymentAlerts)),
          rightElement: (
            <Switch
              value={prefs.paymentAlerts}
              disabled={!supported}
              onValueChange={(v) => changePreference(() => setPaymentAlerts(v))}
              trackColor={{ false: border, true: Colors.primary }}
              thumbColor="#fff"
            />
          ),
        },
        {
          icon: "finger-print-outline" as const,
          label: "App Lock",
          sub: supported
            ? "Ask for Face ID or fingerprint when the app opens"
            : "Not available on the web",
          iconBg: isDark ? "rgba(46,125,50,0.2)" : "#e8f5e9",
          iconColor: Colors.success,
          onPress: () =>
            changePreference(() => setBiometricLock(!prefs.biometricLock)),
          rightElement: (
            <Switch
              value={prefs.biometricLock}
              disabled={!supported}
              onValueChange={(v) => changePreference(() => setBiometricLock(v))}
              trackColor={{ false: border, true: Colors.primary }}
              thumbColor="#fff"
            />
          ),
        },
      ],
    },
    {
      title: "Security & Legal",
      items: [
        {
          icon: "shield-checkmark-outline" as const,
          label: "Security",
          sub: "Change password or deactivate",
          iconBg: isDark ? "rgba(25,118,210,0.2)" : "#e3f2fd",
          iconColor: Colors.primary,
          onPress: () => router.push("/account/security" as never),
          rightElement: null,
        },
        {
          icon: "help-circle-outline" as const,
          label: "Help & Support",
          sub: "FAQs & contact us",
          iconBg: isDark ? "rgba(100,116,139,0.2)" : "#f1f5f9",
          iconColor: textSecondary,
          onPress: () =>
            Alert.alert("Support", "Contact us at support@paynext.com"),
          rightElement: null,
        },
        {
          icon: "document-outline" as const,
          label: "Privacy & Data",
          sub: "What the app stores and sends",
          iconBg: isDark ? "rgba(100,116,139,0.2)" : "#f1f5f9",
          iconColor: textSecondary,
          onPress: () => router.push("/privacy" as never),
          rightElement: null,
        },
      ],
    },
  ];

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: bg }]}
      edges={["top"]}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Page title */}
        <View style={styles.pageTitleRow}>
          <Text style={[styles.pageTitle, { color: textPrimary }]}>
            Profile
          </Text>
          <Text style={[styles.pageSubtitle, { color: textSecondary }]}>
            Manage your account
          </Text>
        </View>

        {/* Profile Header Card */}
        <LinearGradient
          colors={[Colors.primary, Colors.primaryDark]}
          style={styles.profileCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.decorCircle1} />
          <View style={styles.decorCircle2} />
          <View style={styles.profileCardInner}>
            <View style={styles.avatarWrap}>
              <Text style={styles.avatarText}>{getInitials(user.name)}</Text>
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{user.name}</Text>
              <Text style={styles.profileEmail}>{user.email}</Text>
              {user.phone && (
                <Text style={styles.profilePhone}>{user.phone}</Text>
              )}
              <Text style={styles.profileId}>@{user.username}</Text>
            </View>
            <TouchableOpacity
              style={styles.editAvatarBtn}
              onPress={() => setEditOpen(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="pencil" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* Stats Row */}
        <View
          style={[
            styles.statsRow,
            { backgroundColor: surface, borderColor: border },
          ]}
        >
          {[
            {
              label: "Payments",
              value: String(summary.count),
              icon: "receipt-outline" as const,
            },
            {
              label: "Total sent",
              value: formatCurrency(summary.totalSent),
              icon: "send-outline" as const,
            },
            {
              label: "This month",
              value: formatCurrency(summary.monthSpending),
              icon: "calendar-outline" as const,
            },
          ].map((stat, i) => (
            <React.Fragment key={stat.label}>
              {i > 0 && (
                <View
                  style={[styles.statDivider, { backgroundColor: border }]}
                />
              )}
              <View style={styles.stat}>
                <Ionicons name={stat.icon} size={16} color={Colors.primary} />
                <Text style={[styles.statValue, { color: textPrimary }]}>
                  {stat.value}
                </Text>
                <Text style={[styles.statLabel, { color: textSecondary }]}>
                  {stat.label}
                </Text>
              </View>
            </React.Fragment>
          ))}
        </View>

        {/* Menu Sections */}
        {menuSections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: textSecondary }]}>
              {section.title.toUpperCase()}
            </Text>
            <View
              style={[
                styles.menuCard,
                { backgroundColor: surface, borderColor: border },
              ]}
            >
              {section.items.map((item, i) => (
                <React.Fragment key={item.label}>
                  {i > 0 && (
                    <View
                      style={[styles.menuDivider, { backgroundColor: border }]}
                    />
                  )}
                  <TouchableOpacity
                    style={styles.menuItem}
                    onPress={item.onPress}
                    activeOpacity={0.7}
                  >
                    <View
                      style={[
                        styles.menuIconWrap,
                        { backgroundColor: item.iconBg },
                      ]}
                    >
                      <Ionicons
                        name={item.icon}
                        size={18}
                        color={item.iconColor}
                      />
                    </View>
                    <View style={styles.menuText}>
                      <Text style={[styles.menuLabel, { color: textPrimary }]}>
                        {item.label}
                      </Text>
                      <Text style={[styles.menuSub, { color: textSecondary }]}>
                        {item.sub}
                      </Text>
                    </View>
                    {item.rightElement || (
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={textSecondary}
                      />
                    )}
                  </TouchableOpacity>
                </React.Fragment>
              ))}
            </View>
          </View>
        ))}

        {/* Logout */}
        <TouchableOpacity
          style={[
            styles.logoutBtn,
            { borderColor: isDark ? "rgba(239,68,68,0.3)" : "#fecaca" },
          ]}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <Ionicons name="log-out-outline" size={18} color={Colors.errorMid} />
          <Text style={[styles.logoutText, { color: Colors.errorMid }]}>
            Log Out
          </Text>
        </TouchableOpacity>

        <Text style={[styles.version, { color: textSecondary }]}>
          PayNext v1.0.0
        </Text>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        visible={editOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setEditOpen(false)}
      >
        <SafeAreaView
          style={[styles.modalSafe, { backgroundColor: bg }]}
          edges={["top", "bottom"]}
        >
          <View style={[styles.modalHeader, { borderBottomColor: border }]}>
            <TouchableOpacity onPress={() => setEditOpen(false)}>
              <Text style={[styles.modalCancel, { color: textSecondary }]}>
                Cancel
              </Text>
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: textPrimary }]}>
              Edit Profile
            </Text>
            <TouchableOpacity
              onPress={handleSubmit(onProfileSubmit)}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : (
                <Text style={[styles.modalSave, { color: Colors.primary }]}>
                  Save
                </Text>
              )}
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.modalBody}
            keyboardShouldPersistTaps="handled"
          >
            {PROFILE_FIELDS.map((f) => (
              <View key={f.name} style={styles.field}>
                <Text style={[styles.fieldLabel, { color: textPrimary }]}>
                  {f.label}
                  {f.optional && (
                    <Text style={{ color: textSecondary, fontWeight: "400" }}>
                      {" "}
                      (Optional)
                    </Text>
                  )}
                </Text>
                <Controller
                  control={control}
                  name={f.name}
                  render={({ field: { value, onChange, onBlur } }) => (
                    <View
                      style={[
                        styles.inputWrap,
                        {
                          backgroundColor: inputBg,
                          borderColor: errors[f.name]
                            ? Colors.errorMid
                            : border,
                        },
                      ]}
                    >
                      <TextInput
                        style={[styles.textInput, { color: textPrimary }]}
                        value={value ?? ""}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        autoCapitalize={f.capitalize}
                        keyboardType={f.keyboard}
                        placeholder={f.placeholder}
                        placeholderTextColor={textSecondary}
                      />
                    </View>
                  )}
                />
                {errors[f.name] && (
                  <Text style={styles.fieldError}>
                    {errors[f.name]?.message}
                  </Text>
                )}
              </View>
            ))}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 40, gap: 16 },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },

  pageTitleRow: { gap: 2 },
  pageTitle: { fontSize: 28, fontWeight: "800", letterSpacing: -0.6 },
  pageSubtitle: { fontSize: 14 },

  // Profile Card
  profileCard: {
    borderRadius: 24,
    padding: 24,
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
  profileCardInner: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatarWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.3)",
    flexShrink: 0,
  },
  avatarText: { fontSize: 24, fontWeight: "800", color: "#fff" },
  profileInfo: { flex: 1, gap: 2 },
  profileName: { fontSize: 18, fontWeight: "800", color: "#fff" },
  profileEmail: { fontSize: 13, color: "rgba(255,255,255,0.75)" },
  profilePhone: { fontSize: 12, color: "rgba(255,255,255,0.6)" },
  profileId: {
    fontSize: 10,
    color: "rgba(255,255,255,0.5)",
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
    marginTop: 2,
  },
  editAvatarBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  // Stats
  statsRow: {
    flexDirection: "row",
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    ...Shadow.sm,
  },
  stat: { flex: 1, alignItems: "center", gap: 4 },
  statDivider: { width: 1, height: "60%", alignSelf: "center" },
  statValue: { fontSize: 17, fontWeight: "800" },
  statLabel: { fontSize: 11, fontWeight: "500" },

  // Sections
  section: { gap: 8 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    paddingHorizontal: 4,
  },
  menuCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
    ...Shadow.sm,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
  },
  menuIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  menuText: { flex: 1, gap: 1 },
  menuLabel: { fontSize: 14, fontWeight: "600" },
  menuSub: { fontSize: 12 },
  menuDivider: { height: 1, marginLeft: 68 },

  // Logout
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    height: 52,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  logoutText: { fontSize: 15, fontWeight: "700" },

  version: { textAlign: "center", fontSize: 12 },

  // Modal
  modalSafe: { flex: 1 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 16, fontWeight: "700" },
  modalCancel: { fontSize: 15 },
  modalSave: { fontSize: 15, fontWeight: "700" },
  modalBody: { padding: 20, gap: 16 },

  field: { gap: 6 },
  fieldLabel: { fontSize: 14, fontWeight: "600" },
  inputWrap: {
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    height: 50,
    justifyContent: "center",
  },
  textInput: { fontSize: 15, height: "100%" },
  fieldError: { fontSize: 12, color: Colors.errorMid },
});
