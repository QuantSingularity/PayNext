import { useEffect } from "react";
import { AppState } from "react-native";
import { api, useMockData } from "@/lib/api-client";
import { useAuth } from "@/contexts/AuthContext";
import { usePreferences } from "@/contexts/PreferencesContext";
import { notifyNow } from "@/lib/device-features";
import { diffStatuses, statusMap, STATUS_LABELS } from "@/lib/payment-status";
import { loadStatuses, saveStatuses } from "@/lib/preferences";
import { formatCurrency } from "@/lib/utils";

const POLL_MS = 60000;

/**
 * While the app is open, checks the payment list every minute and when the app
 * returns to the foreground. A payment whose status changed (for example one that
 * was held for review and then approved or declined) triggers a local notification.
 * Nothing is sent to a server: the backend has no push service.
 */
export function usePaymentAlerts() {
  const { user } = useAuth();
  const { prefs, ready } = usePreferences();
  const enabled = ready && prefs.paymentAlerts && !!user && !useMockData;
  const userId = user?.id;

  useEffect(() => {
    if (!enabled || !userId) return;
    let cancelled = false;

    const check = async () => {
      const response = await api.getTransactions(200);
      if (cancelled || !response.success || !response.data) return;
      const previous = await loadStatuses(userId);
      if (previous) {
        for (const change of diffStatuses(previous, response.data)) {
          const t = change.transaction;
          await notifyNow(
            `Payment ${STATUS_LABELS[change.to].toLowerCase()}`,
            `${formatCurrency(t.amount)} to ${t.recipient} is now ${STATUS_LABELS[change.to].toLowerCase()}.`,
          );
        }
      }
      await saveStatuses(userId, statusMap(response.data));
    };

    check();
    const timer = setInterval(() => {
      if (AppState.currentState === "active") check();
    }, POLL_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => {
      cancelled = true;
      clearInterval(timer);
      subscription.remove();
    };
  }, [enabled, userId]);
}
