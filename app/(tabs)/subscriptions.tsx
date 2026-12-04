import React, { useCallback, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import { View, ScrollView, ActivityIndicator, Alert } from "react-native";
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
  selectSubscription,
  requestSubscriptionCancellation,
  requestAbsenceCredit,
} from "../../src/api/subscriptionApi";
import { errorMessage } from "../../src/api/client";
import { makeStyles } from "../../styles/subscriptions.styles";
import { fonts } from "../../constants/tokens";
import { useTheme } from "../../src/ThemeContext";
import { useFeatureGuard } from "../../src/useFeatureGuard";
import { MODULES } from "../../src/featureRegistry";
import { resolveRenewalInfo, daysRemainingCopy } from "../../src/subscriptionCopy";

export default function SubscriptionsScreen() {
  useFeatureGuard(MODULES.subscriptions);
  const { theme } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [currentSubscriptions, setCurrentSubscriptions] = useState<any[]>([]);
  const [availablePlans, setAvailablePlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Maid-absence credit request modal
  const [absenceSubId, setAbsenceSubId] = useState<string | null>(null);
  const [absenceDays, setAbsenceDays] = useState("");
  const [absenceReason, setAbsenceReason] = useState("");
  const [submittingAbsence, setSubmittingAbsence] = useState(false);

  // Refetch every time the tab gains focus (tab screens stay mounted, so a
  // mount-only effect would keep showing stale data after a backend change).
  useFocusEffect(
    useCallback(() => {
      fetchSubscriptionData();
    }, [])
  );

  const fetchSubscriptionData = async () => {
    try {
      setLoading(true);

      // 1. Fetch current subscriptions for this customer
      const subData = await getMySubscriptions();
      const allSubs = subData?.data?.items || [];
      console.log("🔬 SUB object keys:", JSON.stringify(allSubs[0] ?? {}, null, 2));
      const activeSubs = allSubs.filter((s: any) => s.status === "active" || s.status === "pending_payment");
      setCurrentSubscriptions(activeSubs);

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

  const handleAddSubscription = (planId?: string, planName?: string) => {
    if (!planId) return;

    // Guard against duplicate active subscriptions: the customer already has an
    // ongoing plan, so block a second one instead of silently creating it.
    if (currentSubscriptions.length > 0) {
      Alert.alert(
        "Active Plan Exists",
        "You already have an active subscription. Please cancel it before subscribing to a new plan."
      );
      return;
    }

    Alert.alert(
      "Subscribe",
      `Are you sure you want to subscribe to ${planName || "this plan"}?`,
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Confirm", 
          onPress: async () => {
             try {
               const response = await selectSubscription(planId);
               Alert.alert("Success", response?.message ?? "Subscribed.");
               fetchSubscriptionData(); // Refresh list
             } catch (err) {
               Alert.alert("Error", errorMessage(err, "Failed to subscribe"));
             }
          }
        }
      ]
    );
  };

  const handleCancelRequest = (subscriptionId: string) => {
    Alert.alert(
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
              Alert.alert("Request Sent", response?.message ?? "Cancellation requested.");
              fetchSubscriptionData(); // Refresh list
            } catch (err) {
              Alert.alert("Error", errorMessage(err, "Failed to request cancellation"));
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
      Alert.alert("Invalid days", "Please enter how many days the maid was absent.");
      return;
    }
    setSubmittingAbsence(true);
    try {
      const response = await requestAbsenceCredit(absenceSubId!, days, absenceReason);
      closeAbsenceModal();
      Alert.alert("Request Sent", response?.message ?? "Request submitted.");
      fetchSubscriptionData();
    } catch (err) {
      Alert.alert("Error", errorMessage(err, "Failed to submit request"));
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

            return (
            <View key={sub.id || index} style={styles.activeCard}>
              <View style={styles.activeCardHeader}>
                <StatusPill
                  tone={!sub.status || sub.status === "active" ? "success" : "neutral"}
                  label={sub.status ? sub.status.charAt(0).toUpperCase() + sub.status.slice(1) : "Active"}
                />
              </View>

              <Text style={styles.planName}>{sub.plan?.name || "Custom Plan"}</Text>
              <Text style={styles.planPrice}>
                ₹{sub.amount_paid || sub.plan?.base_price || "—"} / month
              </Text>

              {/* RENEWAL — when the backend gives us a date/day-count/auto-renew
                  flag, show it plainly rather than leaving the plan's end date
                  a mystery. If it gives us none of them, say so instead of
                  silently showing nothing. */}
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

              <View style={styles.actionRow}>
                <PrimaryButton
                  title="Report absence"
                  icon="calendar-outline"
                  variant="secondary"
                  size="md"
                  onPress={() => setAbsenceSubId(sub.id)}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  title="Cancel plan"
                  variant="ghost"
                  size="md"
                  onPress={() => handleCancelRequest(sub.id)}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
            );
          })
        )}

        {/* --- SECTION: AVAILABLE PLANS --- */}
        <SectionHeader title="Available plans" style={styles.section} />

        {availablePlans.length === 0 ? (
          <Text style={{ color: theme.textSecondary, textAlign: "center", marginVertical: 16 }}>
            No standard plans loaded.
          </Text>
        ) : (
          availablePlans.map((plan, index) => (
            <View key={plan.id || index} style={styles.availableCard}>
              <Text style={styles.availablePlanName}>{plan.name || "Plan"}</Text>
              <Text style={styles.availablePlanPrice}>
                ₹{plan.price ?? plan.base_price ?? "—"} <Text style={{ fontSize: 16, color: theme.textSecondary, fontFamily: fonts.displaySemibold }}>/month</Text>
              </Text>

              <PrimaryButton
                title="Subscribe"
                variant="secondary"
                onPress={() => handleAddSubscription(plan.id, plan.name)}
                style={styles.subscribeButton}
              />
            </View>
          ))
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
    </SafeAreaView>
  );
}
