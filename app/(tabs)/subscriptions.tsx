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
import { T, useT } from "../../src/useT";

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
  const t = useT();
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
      appAlert(t("plans.activePlanTitle"), t("plans.activePlanText"));
      return;
    }
    const unpaid = currentSubscriptions.find(
      (sub) => sub.status === "pending_payment" && (sub.plan_id ?? sub.plan?.id) !== planId
    );

    appAlert(
      t("plans.subscribe"),
      unpaid
        ? t("plans.replaceUnpaid", { old: planLabel(unpaid, t), plan: planName || t("plans.thisPlan") })
        : t("plans.continueToPay", { plan: planName || t("plans.thisPlan") }),
      [
        { text: t("plans.cancel"), style: "cancel" },
        { text: t("plans.continue"), onPress: () => pay(`plan:${planId}`, () => checkoutPlan(planId)) },
      ]
    );
  };

  const handleCancelRequest = (subscriptionId: string) => {
    appAlert(
      t("plans.cancelTitle"),
      t("plans.cancelText"),
      [
        { text: t("plans.cancel"), style: "cancel" },
        {
          text: t("plans.cancelConfirm"),
          style: "destructive",
          onPress: async () => {
            try {
              const response = await requestSubscriptionCancellation(subscriptionId);
              setSentCancel((prev) => new Set(prev).add(subscriptionId));
              appAlert(t("plans.requestSent"), response?.message ?? t("plans.cancelSent"));
              fetchSubscriptionData(); // Refresh list
            } catch (err) {
              appAlert(t("plans.error"), errorMessage(err, t("plans.cancelFailed")));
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
      appAlert(t("plans.invalidDaysTitle"), t("plans.invalidDaysText"));
      return;
    }
    setSubmittingAbsence(true);
    try {
      const response = await requestAbsenceCredit(absenceSubId!, days, absenceReason);
      closeAbsenceModal();
      appAlert(t("plans.requestSent"), response?.message ?? t("plans.absenceSent"));
      fetchSubscriptionData();
    } catch (err) {
      appAlert(t("plans.error"), errorMessage(err, t("plans.absenceFailed")));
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
          title={t("plans.title")}
          subtitle={t("plans.subtitle")}
          style={styles.screenHeader}
        />

        {/* --- SECTION: ACTIVE SUBSCRIPTIONS --- */}
        <SectionHeader title={t("plans.yourPlans")} style={styles.section} />

        {currentSubscriptions.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="card-outline" size={48} color={theme.textTertiary} />
            <Text style={styles.emptyStateTitle}>{t("plans.emptyTitle")}</Text>
            <Text style={styles.emptyStateText}>
              {t("plans.emptyText")}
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
                      ? t("plans.awaitingPayment")
                      : sub.status && sub.status !== "active"
                        ? sub.status.charAt(0).toUpperCase() + sub.status.slice(1)
                        : t("plans.active")
                  }
                />
              </View>

              <Text style={styles.planName}>{planLabel(sub, t)}</Text>
              <Text style={styles.planPrice}>
                {t("plans.perMonth", { amount: `₹${sub.amount_paid || sub.plan?.base_price || "—"}` })}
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
                    {t("plans.startsAfterPayment")}
                  </Text>
                </View>
              ) : (
              <View style={{ marginTop: 10, marginBottom: 4, gap: 4 }}>
                {renewal.endDate && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Ionicons name="calendar-outline" size={13} color={theme.textSecondary} />
                    <Text style={{ fontSize: 12.5, color: theme.textSecondary, fontFamily: fonts.medium }}>
                      {t("plans.renewsOn", {
                        date: renewal.endDate.toLocaleDateString(t.locale, {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        }),
                      })}
                    </Text>
                  </View>
                )}
                {renewal.daysRemaining != null && (
                  <Text style={{ fontSize: 12.5, color: theme.textTertiary, fontFamily: fonts.medium }}>
                    {daysRemainingCopy(renewal.daysRemaining, t)}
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
                      {t(renewal.autoRenew ? "plans.autoRenewOn" : "plans.autoRenewOff")}
                    </Text>
                  </View>
                )}
                {!hasRenewalInfo && (
                  <Text style={{ fontSize: 12, color: theme.textTertiary, fontStyle: "italic" }}>
                    {t("plans.noRenewalInfo")}
                  </Text>
                )}
              </View>
              )}

              {/* WHAT'S OWED — a new plan, renewal or plan change waiting on payment. */}
              {owed && (
                <View style={[styles.owedBox, owed.is_overdue && styles.owedBoxOverdue]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.owedTitle, owed.is_overdue && { color: theme.danger }]}>
                      {!owed.due_date
                        ? t("plans.payAmount", { amount: rupees(owed.total_amount) })
                        : owed.is_overdue
                          ? t("plans.payOverdue", { amount: rupees(owed.total_amount) })
                          : t("plans.payBy", { amount: rupees(owed.total_amount), date: shortDate(owed.due_date, t) })}
                    </Text>
                    <Text style={styles.owedSub} numberOfLines={2}>
                      {owed.description || owed.invoice_number}
                    </Text>
                  </View>
                  <PrimaryButton
                    title={t("plans.pay")}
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
                    <Text style={styles.requestTitle}>{t("plans.cancellationRequested")}</Text>
                    <Text style={styles.requestSub}>
                      {cancelRequest.created_at ? t("plans.sentOn", { date: shortDate(fromUtc(cancelRequest.created_at), t) }) : ""}
                      {t("plans.cancelWaiting")}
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
                      {!absenceRequest.absence_days
                        ? t("plans.absenceReported")
                        : absenceRequest.absence_days === 1
                          ? t("plans.absenceDayOne")
                          : t("plans.absenceDays", { count: absenceRequest.absence_days })}
                    </Text>
                    <Text style={styles.requestSub}>
                      {t("plans.absenceWaiting", { date: shortDate(fromUtc(absenceRequest.created_at), t) })}
                    </Text>
                  </View>
                </View>
              )}

              {!awaitingPayment && (
              <View style={styles.actionRow}>
                <PrimaryButton
                  title={t("plans.reportAbsence")}
                  icon="calendar-outline"
                  variant="secondary"
                  size="md"
                  onPress={() => setAbsenceSubId(sub.id)}
                  style={{ flex: 1 }}
                />
                {!cancelRequest && (
                  <PrimaryButton
                    title={t("plans.cancelPlan")}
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
          accessibilityLabel={unpaid.count ? t("plans.invoicesUnreadA11y", { count: unpaid.count }) : t("plans.invoices")}
        >
          <Ionicons name="receipt-outline" size={20} color={theme.text} />
          <View style={{ flex: 1 }}>
            <Text style={styles.invoicesTitle}>{t("plans.invoices")}</Text>
            <Text style={styles.invoicesSub}>
              {unpaid.count
                ? t("plans.invoicesUnpaid", { count: unpaid.count, amount: rupees(unpaid.amount) })
                : t("plans.invoicesSub")}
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
        <SectionHeader title={t("plans.availablePlans")} style={styles.section} />

        {availablePlans.length === 0 ? (
          <Text style={{ color: theme.textSecondary, textAlign: "center", marginVertical: 16 }}>
            {t("plans.noPlans")}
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
              <Text style={styles.availablePlanName}>{plan.name || t("plans.plan")}</Text>
              <Text style={styles.availablePlanPrice}>
                ₹{plan.price ?? plan.base_price ?? "—"} <Text style={{ fontSize: 16, color: theme.textSecondary, fontFamily: fonts.displaySemibold }}>{t("plans.month")}</Text>
              </Text>

              <PrimaryButton
                title={t(isCurrent ? "plans.currentPlan" : "plans.subscribe")}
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
        <DialogTitle>{t("plans.absenceDialogTitle")}</DialogTitle>
        <DialogMessage>
          {t("plans.absenceDialogText")}
        </DialogMessage>

        <Text style={{ fontSize: 12, fontFamily: fonts.displaySemibold, color: theme.textSecondary, marginBottom: 6 }}>
          {t("plans.daysAbsent")}
        </Text>
        <TextInput
          style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: theme.text, backgroundColor: theme.bg, marginBottom: 14 }}
          placeholder={t("plans.daysPlaceholder")}
          placeholderTextColor={theme.textTertiary}
          keyboardType="number-pad"
          value={absenceDays}
          onChangeText={setAbsenceDays}
        />

        <Text style={{ fontSize: 12, fontFamily: fonts.displaySemibold, color: theme.textSecondary, marginBottom: 6 }}>
          {t("plans.reasonOptional")}
        </Text>
        <TextInput
          style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: theme.text, backgroundColor: theme.bg, minHeight: 70, textAlignVertical: "top", marginBottom: 18 }}
          placeholder={t("plans.reasonPlaceholder")}
          placeholderTextColor={theme.textTertiary}
          multiline
          value={absenceReason}
          onChangeText={setAbsenceReason}
        />

        <DialogActions>
          <PrimaryButton title={t("plans.cancel")} variant="ghost" size="md" onPress={closeAbsenceModal} disabled={submittingAbsence} />
          <PrimaryButton title={t("plans.submit")} size="md" onPress={submitAbsenceCredit} loading={submittingAbsence} />
        </DialogActions>
      </ConfirmDialog>
      {resultView}
    </SafeAreaView>
  );
}

const planLabel = (sub: any, t: T): string => sub?.plan?.name || sub?.plan_name || t("plans.customPlan");
