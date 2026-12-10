import React, { useCallback, useMemo, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { View, ScrollView, ActivityIndicator, Pressable } from "react-native";
import { Text, TextInput } from "../../components/ui/Text";
import ConfirmDialog, { DialogActions, DialogMessage, DialogTitle } from "../../components/ui/ConfirmDialog";
import { ScreenHeader } from "../../components/ui/ScreenHeader";
import { SectionHeader } from "../../components/ui/SectionHeader";
import { StatusPill } from "../../components/ui/StatusPill";
import PrimaryButton from "../../components/PrimaryButton";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  getAvailablePlans,
  getMySubscriptions,
  requestSubscriptionCancellation,
  requestAbsenceCredit,
} from "../../src/api/subscriptionApi";
import { errorMessage } from "../../src/api/client";
import { checkoutPlan, getInvoices, payInvoice, PendingInvoice } from "../../src/api/billingApi";
import { usePayment } from "../../src/usePayment";
import { useForegroundRefresh } from "../../src/useForegroundRefresh";
import { fromUtc, rupees, shortDate } from "../../src/billingCopy";
import { makeStyles } from "../../styles/subscriptions.styles";
import { fonts } from "../../constants/tokens";
import { useTheme } from "../../src/ThemeContext";
import { useFeatureGuard } from "../../src/useFeatureGuard";
import { MODULES } from "../../src/featureRegistry";
import { resolveRenewalInfo, daysRemainingCopy } from "../../src/subscriptionCopy";
import { appAlert } from "../../src/appAlert";

/** A request on a subscription the society admin hasn't decided yet. */
type OpenRequest = {
  id: string;
  request_type: "cancellation" | "absence_credit";
  reason: string | null;
  absence_days: number | null;
  created_at: string;
};

export default function SubscriptionsScreen() {
  useFeatureGuard(MODULES.subscriptions);
  const { theme } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [currentSubscriptions, setCurrentSubscriptions] = useState<any[]>([]);
  const [availablePlans, setAvailablePlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [unpaid, setUnpaid] = useState<{ count: number; amount: number }>({ count: 0, amount: 0 });
  const router = useRouter();

  // Maid-absence credit request modal
  const [absenceSubId, setAbsenceSubId] = useState<string | null>(null);
  const [absenceDays, setAbsenceDays] = useState("");
  const [absenceReason, setAbsenceReason] = useState("");
  const [submittingAbsence, setSubmittingAbsence] = useState(false);

  // Cancellation requests sent this session. Only used while the server
  // doesn't return `open_requests` yet; once it does, the server wins (so an
  // approved or rejected request disappears on the next fetch).
  const [sentCancel, setSentCancel] = useState<Set<string>>(() => new Set());

  // Refetch every time the tab gains focus (tab screens stay mounted, so a
  // mount-only effect would keep showing stale data after a backend change).
  useFocusEffect(
    useCallback(() => {
      fetchSubscriptionData();
    }, [])
  );

  const fetchSubscriptionData = async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);

      // 1. Fetch current subscriptions for this customer
      const subData = await getMySubscriptions();
      const allSubs = subData?.data?.items || [];
      console.log("🔬 SUB object keys:", JSON.stringify(allSubs[0] ?? {}, null, 2));
      const activeSubs = allSubs.filter((s: any) => s.status === "active" || s.status === "pending_payment");
      setCurrentSubscriptions(activeSubs);

      // Unpaid invoices, for the Invoices row's badge. Not critical: a failure
      // here must not blank the plans.
      getInvoices("pending", 1, 1)
        .then((inv) => setUnpaid({ count: inv?.pending_count ?? 0, amount: inv?.pending_amount ?? 0 }))
        .catch(() => {});

      // 2. Fetch available plans
      const plansData = await getAvailablePlans();
      if (plansData?.data?.items) {
        setAvailablePlans(plansData.data.items);
        console.log("🔬 PLAN object keys:", JSON.stringify(plansData.data.items[0] ?? {}, null, 2));
      }
    } catch (error) {
      console.error("Error fetching subscriptions:", error);
    } finally {
      setLoading(false);
    }
  };

  // After a payment, refresh in place rather than flashing the full-screen spinner.
  const quietRefresh = useCallback(() => fetchSubscriptionData(true), []);
  const { pay, busy, resultView } = usePayment(quietRefresh);
  useForegroundRefresh(quietRefresh);

  const handleAddSubscription = (planId?: string, planName?: string) => {
    if (!planId) return;

    // A live plan blocks a new one (the server answers 422). An unpaid one
    // doesn't: picking another plan cancels its invoice and starts a new one.
    const live = currentSubscriptions.filter((sub) => sub.status === "active");
    if (live.length > 0) {
      appAlert(
        "Active Plan Exists",
        "You already have an active subscription. Please cancel it before subscribing to a new plan."
      );
      return;
    }
    const unpaid = currentSubscriptions.find(
      (sub) => sub.status === "pending_payment" && (sub.plan_id ?? sub.plan?.id) !== planId
    );

    appAlert(
      "Subscribe",
      unpaid
        ? `This replaces your unpaid ${planLabel(unpaid)}. Continue to payment for ${planName || "this plan"}?`
        : `Continue to payment for ${planName || "this plan"}? Your plan starts as soon as it's paid.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Continue", onPress: () => pay(`plan:${planId}`, () => checkoutPlan(planId)) },
      ]
    );
  };

  const handleCancelRequest = (subscriptionId: string) => {
    appAlert(
      "Request Cancellation",
      "Our team will process your cancellation request. Do you want to proceed?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Yes, Request", 
          style: "destructive",
          onPress: async () => {
            try {
              const response = await requestSubscriptionCancellation(subscriptionId);
              setSentCancel((prev) => new Set(prev).add(subscriptionId));
              appAlert("Request Sent", response?.message ?? "Cancellation requested.");
              fetchSubscriptionData(); // Refresh list
            } catch (err) {
              appAlert("Error", errorMessage(err, "Failed to request cancellation"));
            }
          }
        }
      ]
    );
  };

  const closeAbsenceModal = () => {
    setAbsenceSubId(null);
    setAbsenceDays("");
    setAbsenceReason("");
  };

  const submitAbsenceCredit = async () => {
    const days = parseInt(absenceDays, 10);
    if (!days || days < 1) {
      appAlert("Invalid days", "Please enter how many days the maid was absent.");
      return;
    }
    setSubmittingAbsence(true);
    try {
      const response = await requestAbsenceCredit(absenceSubId!, days, absenceReason);
      closeAbsenceModal();
      appAlert("Request Sent", response?.message ?? "Request submitted.");
      fetchSubscriptionData();
    } catch (err) {
      appAlert("Error", errorMessage(err, "Failed to submit request"));
    } finally {
      setSubmittingAbsence(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        
        <ScreenHeader
          title="Subscriptions"
          subtitle="Manage your plans and billing"
          style={styles.screenHeader}
        />

        {/* --- SECTION: ACTIVE SUBSCRIPTIONS --- */}
        <SectionHeader title="Your plans" style={styles.section} />

        {currentSubscriptions.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="card-outline" size={48} color={theme.textTertiary} />
            <Text style={styles.emptyStateTitle}>No Active Subscriptions</Text>
            <Text style={styles.emptyStateText}>
              You don&apos;t have any ongoing plans. Explore our deals below to get started.
            </Text>
          </View>
        ) : (
          currentSubscriptions.map((sub, index) => {
            const renewal = resolveRenewalInfo(sub);
            const hasRenewalInfo =
              renewal.endDate != null || renewal.daysRemaining != null || renewal.autoRenew != null;
            const awaitingPayment = sub.status === "pending_payment";
            const owed: PendingInvoice | null = sub.pending_invoice ?? null;
            const openRequests: OpenRequest[] = sub.open_requests ?? [];
            const cancelRequest: Partial<OpenRequest> | null =
              openRequests.find((r) => r.request_type === "cancellation") ??
              (sub.open_requests === undefined && sentCancel.has(sub.id) ? {} : null);
            const absenceRequest = openRequests.find((r) => r.request_type === "absence_credit") ?? null;

            return (
            <View key={sub.id || index} style={styles.activeCard}>
              <View style={styles.activeCardHeader}>
                <StatusPill
                  tone={awaitingPayment ? "warning" : !sub.status || sub.status === "active" ? "success" : "neutral"}
                  label={
                    awaitingPayment
                      ? "Awaiting payment"
                      : sub.status
                        ? sub.status.charAt(0).toUpperCase() + sub.status.slice(1)
                        : "Active"
                  }
                />
              </View>

              <Text style={styles.planName}>{planLabel(sub)}</Text>
              <Text style={styles.planPrice}>
                ₹{sub.amount_paid || sub.plan?.base_price || "—"} / month
              </Text>

              {/* RENEWAL — when the backend gives us a date/day-count/auto-renew
                  flag, show it plainly rather than leaving the plan's end date
                  a mystery. If it gives us none of them, say so instead of
                  silently showing nothing. */}
              {/* An unpaid plan's dates are placeholders: the term starts on payment. */}
              {awaitingPayment ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 }}>
                  <Ionicons name="hourglass-outline" size={13} color={theme.textSecondary} />
                  <Text style={{ fontSize: 12.5, color: theme.textSecondary, fontFamily: fonts.medium }}>
                    Starts after payment
                  </Text>
                </View>
              ) : (
              <View style={{ marginTop: 10, marginBottom: 4, gap: 4 }}>
                {renewal.endDate && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Ionicons name="calendar-outline" size={13} color={theme.textSecondary} />
                    <Text style={{ fontSize: 12.5, color: theme.textSecondary, fontFamily: fonts.medium }}>
                      Renews on{" "}
                      {renewal.endDate.toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </Text>
                  </View>
                )}
                {renewal.daysRemaining != null && (
                  <Text style={{ fontSize: 12.5, color: theme.textTertiary, fontFamily: fonts.medium }}>
                    {daysRemainingCopy(renewal.daysRemaining)}
                  </Text>
                )}
                {renewal.autoRenew != null && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Ionicons
                      name={renewal.autoRenew ? "sync-circle" : "sync-circle-outline"}
                      size={14}
                      color={renewal.autoRenew ? theme.success : theme.textTertiary}
                    />
                    <Text style={{ fontSize: 12.5, color: theme.textSecondary, fontFamily: fonts.medium }}>
                      {renewal.autoRenew
                        ? "Renews automatically until you cancel"
                        : "Won't renew automatically"}
                    </Text>
                  </View>
                )}
                {!hasRenewalInfo && (
                  <Text style={{ fontSize: 12, color: theme.textTertiary, fontStyle: "italic" }}>
                    Renewal date not available — contact support for details.
                  </Text>
                )}
              </View>
              )}

              {/* WHAT'S OWED — a new plan, renewal or plan change waiting on payment. */}
              {owed && (
                <View style={[styles.owedBox, owed.is_overdue && styles.owedBoxOverdue]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.owedTitle, owed.is_overdue && { color: theme.danger }]}>
                      Pay {rupees(owed.total_amount)}
                      {owed.due_date ? (owed.is_overdue ? " · overdue" : ` by ${shortDate(owed.due_date)}`) : ""}
                    </Text>
                    <Text style={styles.owedSub} numberOfLines={2}>
                      {owed.description || owed.invoice_number}
                    </Text>
                  </View>
                  <PrimaryButton
                    title="Pay"
                    size="md"
                    onPress={() => pay(owed.id, () => payInvoice(owed.id))}
                    loading={busy === owed.id}
                    disabled={!!busy && busy !== owed.id}
                  />
                </View>
              )}

              {/* OPEN REQUESTS — sent, waiting on the society admin. */}
              {cancelRequest && (
                <View style={styles.requestBox} accessibilityRole="text">
                  <Ionicons name="time-outline" size={18} color={theme.warning} style={{ marginTop: 1 }} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.requestTitle}>Cancellation requested</Text>
                    <Text style={styles.requestSub}>
                      {cancelRequest.created_at ? `Sent ${shortDate(fromUtc(cancelRequest.created_at))} · ` : ""}
                      Waiting for your society to confirm. Your plan stays active until then.
                    </Text>
                    {!!cancelRequest.reason && (
                      <Text style={styles.requestReason} numberOfLines={2}>
                        &ldquo;{cancelRequest.reason}&rdquo;
                      </Text>
                    )}
                  </View>
                </View>
              )}
              {absenceRequest && (
                <View style={styles.requestBox} accessibilityRole="text">
                  <Ionicons name="calendar-outline" size={18} color={theme.warning} style={{ marginTop: 1 }} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.requestTitle}>
                      Absence reported
                      {absenceRequest.absence_days
                        ? ` · ${absenceRequest.absence_days} ${absenceRequest.absence_days === 1 ? "day" : "days"}`
                        : ""}
                    </Text>
                    <Text style={styles.requestSub}>
                      Sent {shortDate(fromUtc(absenceRequest.created_at))} · Waiting for your society to approve the extra days.
                    </Text>
                  </View>
                </View>
              )}

              {!awaitingPayment && (
              <View style={styles.actionRow}>
                <PrimaryButton
                  title="Report absence"
                  icon="calendar-outline"
                  variant="secondary"
                  size="md"
                  onPress={() => setAbsenceSubId(sub.id)}
                  style={{ flex: 1 }}
                />
                {!cancelRequest && (
                  <PrimaryButton
                    title="Cancel plan"
                    variant="ghost"
                    size="md"
                    onPress={() => handleCancelRequest(sub.id)}
                    style={{ flex: 1 }}
                  />
                )}
              </View>
              )}
            </View>
            );
          })
        )}

        {/* --- INVOICES --- */}
        <Pressable
          onPress={() => router.push("/invoices")}
          style={({ pressed }) => [styles.invoicesRow, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel={unpaid.count ? `Invoices, ${unpaid.count} unpaid` : "Invoices"}
        >
          <Ionicons name="receipt-outline" size={20} color={theme.text} />
          <View style={{ flex: 1 }}>
            <Text style={styles.invoicesTitle}>Invoices</Text>
            <Text style={styles.invoicesSub}>
              {unpaid.count
                ? `${unpaid.count} unpaid · ${rupees(unpaid.amount)} due`
                : "Payments, receipts and PDFs"}
            </Text>
          </View>
          {!!unpaid.count && (
            <View style={styles.invoicesBadge}>
              <Text style={styles.invoicesBadgeText}>{unpaid.count}</Text>
            </View>
          )}
          <Ionicons name="chevron-forward" size={18} color={theme.textTertiary} />
        </Pressable>

        {/* --- SECTION: AVAILABLE PLANS --- */}
        <SectionHeader title="Available plans" style={styles.section} />

        {availablePlans.length === 0 ? (
          <Text style={{ color: theme.textSecondary, textAlign: "center", marginVertical: 16 }}>
            No standard plans loaded.
          </Text>
        ) : (
          availablePlans.map((plan, index) => {
            // The plan they're already on: nothing to buy, so say so instead of
            // offering a Subscribe that can only refuse.
            const isCurrent = currentSubscriptions.some(
              (sub) => sub.status === "active" && (sub.plan_id ?? sub.plan?.id) === plan.id
            );
            return (
            <View key={plan.id || index} style={styles.availableCard}>
              <Text style={styles.availablePlanName}>{plan.name || "Plan"}</Text>
              <Text style={styles.availablePlanPrice}>
                ₹{plan.price ?? plan.base_price ?? "—"} <Text style={{ fontSize: 16, color: theme.textSecondary, fontFamily: fonts.displaySemibold }}>/month</Text>
              </Text>

              <PrimaryButton
                title={isCurrent ? "Your current plan" : "Subscribe"}
                variant="secondary"
                loading={busy === `plan:${plan.id}`}
                disabled={isCurrent || (!!busy && busy !== `plan:${plan.id}`)}
                onPress={() => handleAddSubscription(plan.id, plan.name)}
                style={styles.subscribeButton}
              />
            </View>
            );
          })
        )}
      </ScrollView>

      {/* Maid-absence credit request dialog */}
      <ConfirmDialog visible={!!absenceSubId} onClose={closeAbsenceModal}>
        <DialogTitle>Report maid absence</DialogTitle>
        <DialogMessage>
          Tell us how many days the maid was absent. The admin will review and, if approved, add those days back to your subscription.
        </DialogMessage>

        <Text style={{ fontSize: 12, fontFamily: fonts.displaySemibold, color: theme.textSecondary, marginBottom: 6 }}>
          Days absent *
        </Text>
        <TextInput
          style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: theme.text, backgroundColor: theme.bg, marginBottom: 14 }}
          placeholder="e.g. 3"
          placeholderTextColor={theme.textTertiary}
          keyboardType="number-pad"
          value={absenceDays}
          onChangeText={setAbsenceDays}
        />

        <Text style={{ fontSize: 12, fontFamily: fonts.displaySemibold, color: theme.textSecondary, marginBottom: 6 }}>
          Reason (optional)
        </Text>
        <TextInput
          style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: theme.text, backgroundColor: theme.bg, minHeight: 70, textAlignVertical: "top", marginBottom: 18 }}
          placeholder="Add any details for the admin..."
          placeholderTextColor={theme.textTertiary}
          multiline
          value={absenceReason}
          onChangeText={setAbsenceReason}
        />

        <DialogActions>
          <PrimaryButton title="Cancel" variant="ghost" size="md" onPress={closeAbsenceModal} disabled={submittingAbsence} />
          <PrimaryButton title="Submit" size="md" onPress={submitAbsenceCredit} loading={submittingAbsence} />
        </DialogActions>
      </ConfirmDialog>
      {resultView}
    </SafeAreaView>
  );
}

const planLabel = (sub: any): string => sub?.plan?.name || sub?.plan_name || "Custom Plan";
