import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useMemo, useState } from "react";
import { Image, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "../../components/ui/Text";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLanguage } from "../../src/LanguageContext";
import { fonts } from "../../constants/tokens";
import { useTheme } from "../../src/ThemeContext";
import { Theme } from "../../constants/themes";
import TodaysHelp from "../../components/TodaysHelp";
import ThemeToggle from "../../components/ThemeToggle";
import { StatusPill } from "../../components/ui/StatusPill";
import PrimaryButton from "../../components/PrimaryButton";
import { SectionHeader } from "../../components/ui/SectionHeader";
import ExpandableFab, { FabAction } from "../../components/ui/ExpandableFab";
import { resolveRenewalInfo } from "../../src/subscriptionCopy";
import { payInvoice, PendingInvoice } from "../../src/api/billingApi";
import { usePayment } from "../../src/usePayment";
import { useForegroundRefresh } from "../../src/useForegroundRefresh";
import { invoiceTypeLabel, rupees, shortDate } from "../../src/billingCopy";
import { getMySubscriptions } from "../../src/api/subscriptionApi";
import { getPendingApprovals } from "../../src/api/visitorApi";
import { getMyResidence } from "../../src/api/societyApi";
import { getAttendanceHistory } from "../../src/api/attendanceApi";
import SocietySkyline, { SKYLINE } from "../../components/brand/SocietySkyline";
import { useFeature, useRefreshFeatures } from "../../src/FeatureContext";
import { useNotifications } from "../../src/NotificationContext";
import { MODULES } from "../../src/featureRegistry";

/**
 * Dashboard.
 *
 * Layout follows one rule: the screen answers "what needs me right now?" from
 * the top down. Anything urgent (someone at the gate) outranks the daily core
 * (today's help), which outranks navigation (quick actions).
 *
 * Restraint is deliberate — accent colour is spent only on things that are
 * actionable or urgent, so it keeps its meaning. Everything else is surface,
 * border and type.
 */

type MonthStats = { present: number; late: number; absent: number; pct: number };

const monthKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

export default function DashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const s = useMemo(() => makeStyles(theme), [theme]);
  useLanguage();

  // Feature flags drive what this screen surfaces. Refresh the set on mount so
  // the right modules show immediately after login.
  const refreshFeatures = useRefreshFeatures();
  const { unreadCount } = useNotifications();
  const visitorsEnabled = useFeature(MODULES.visitors);
  const ticketsEnabled = useFeature(MODULES.tickets);
  const communityEnabled = useFeature(MODULES.community);
  const attendanceEnabled = useFeature(MODULES.attendance);
  const chatbotEnabled = useFeature(MODULES.chatbot);
  const subscriptionsEnabled = useFeature(MODULES.subscriptions);

  const [name, setName] = useState("there");
  const [image, setImage] = useState<string | null>(null);
  const [location, setLocation] = useState("");
  const [pendingCount, setPendingCount] = useState(0);
  // undefined = not loaded yet (no card flashes in), null = no plan.
  const [plan, setPlan] = useState<any | null | undefined>(undefined);
  const [unpaidCount, setUnpaidCount] = useState(0);
  const [month, setMonth] = useState<MonthStats | null>(null);

  const load = useCallback(async () => {
    try {
      // Make sure the society's enabled-module set is fresh (e.g. just after login).
      refreshFeatures();
      const userStr = await AsyncStorage.getItem("user");
      const user = userStr ? JSON.parse(userStr) : null;
      if (!user?.id) return;

      const raw =
        (user?.first_name && String(user.first_name).trim()) ||
        (user?.name && String(user.name).trim()) ||
        "there";
      setName(raw.charAt(0).toUpperCase() + raw.slice(1));
      setImage(user?.profile_image || null);

      // Login only caches society_id/tower_id (IDs); the names are nullable and
      // often unpopulated, so resolve them from the ids (see getMyResidence).
      const r = await getMyResidence();
      setLocation(
        [r.societyName, r.towerName, r.flatNumber ? `Flat ${r.flatNumber}` : null]
          .filter(Boolean)
          .join("  ·  ") || "Your home"
      );

      if (visitorsEnabled) {
        try {
          const p = await getPendingApprovals();
          const list = p?.data?.items ?? p?.data ?? p?.items ?? [];
          setPendingCount(Array.isArray(list) ? list.length : 0);
        } catch {}
      } else {
        setPendingCount(0);
      }

      if (attendanceEnabled) {
        try {
          const h = (await getAttendanceHistory(monthKey()))?.data;
          if (h) {
            setMonth({
              present: Number(h.total_present) || 0,
              late: Number(h.total_late) || 0,
              absent: Number(h.total_absent) || 0,
              pct: Math.round(Number(h.attendance_pct) || 0),
            });
          }
        } catch {}
      } else {
        setMonth(null);
      }

      if (subscriptionsEnabled) {
        try {
          const sj = await getMySubscriptions();
          const subs: any[] = sj?.data?.items ?? [];
          // The plan that matters: an active one, else one waiting on payment.
          const current =
            subs.find((x) => x.status === "active") ?? subs.find((x) => x.status === "pending_payment") ?? null;
          setPlan(current);
          setUnpaidCount(subs.filter((x) => x.pending_invoice).length);
        } catch {}
      } else {
        setPlan(null);
        setUnpaidCount(0);
      }
    } catch {}
  }, [refreshFeatures, visitorsEnabled, subscriptionsEnabled, attendanceEnabled]);

  // Refetch on focus too: coming back from Plans or a payment must show it.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );
  useForegroundRefresh(load);
  const { pay, busy, resultView } = usePayment(load);

  const greeting = () => {
    const h = new Date().getHours();
    return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  };
  const today = new Date()
    .toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })
    .replace(",", " ·")
    .toUpperCase();
  const initials = name ? name.trim().split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase() : "?";

  type Shortcut = {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    tint: keyof Theme["tints"];
    badge?: number;
    onPress: () => void;
  };
  // At most four, so they fit one row. Held-back modules drop out on their own.
  const shortcuts: Shortcut[] = [
    subscriptionsEnabled && { label: "Plans", icon: "card-outline", tint: "lilac", onPress: () => router.push("/(tabs)/subscriptions") },
    subscriptionsEnabled && { label: "Invoices", icon: "receipt-outline", tint: "marigold", badge: unpaidCount, onPress: () => router.push("/invoices") },
    attendanceEnabled && { label: "Attendance", icon: "calendar-outline", tint: "sage", onPress: () => router.push("/attendance-history") },
    visitorsEnabled && { label: "Invite guest", icon: "person-add-outline", tint: "peach", onPress: () => router.push("/visitor/invite") },
    ticketsEnabled && { label: "Raise ticket", icon: "construct-outline", tint: "peach", onPress: () => router.push("/society/create-ticket") },
    communityEnabled && { label: "Community", icon: "chatbubbles-outline", tint: "sage", onPress: () => router.push("/(tabs)/community") },
    { label: "Help", icon: "help-buoy-outline", tint: "peach", onPress: () => router.push("/help") },
  ].filter(Boolean).slice(0, 4) as Shortcut[];

  const fabActions: FabAction[] = [
    { key: "ask-ai", icon: "sparkles", label: "Ask AI", onPress: () => router.push("/(tabs)/chatbot") },
  ];

  return (
    <View style={s.root}>
      <ScrollView
        contentContainerStyle={[s.scroll, { paddingTop: insets.top + 8 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER — identity left, utilities right. Nothing else competes here. */}
        <Animated.View entering={FadeInDown.duration(400)} style={s.header}>
          <TouchableOpacity
            onPress={() => router.push("/(tabs)/profile")}
            activeOpacity={0.7}
            style={s.avatar}
            accessibilityRole="button"
            accessibilityLabel="Open your profile"
          >
            {image ? <Image source={{ uri: image }} style={s.avatarImg} /> : <Text style={s.avatarText}>{initials}</Text>}
          </TouchableOpacity>

          <View style={s.headerActions}>
            <TouchableOpacity
              style={s.iconBtn}
              onPress={() => router.push("/notifications")}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={
                unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"
              }
            >
              <Ionicons name="notifications-outline" size={18} color={theme.textSecondary} />
              {unreadCount > 0 && (
                <View style={s.badge}>
                  <Text style={s.badgeText}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
            <ThemeToggle />
          </View>
        </Animated.View>

        {/* HERO — the society from onboarding, now home: the towers glow
            softly behind the greeting and one window, yours, stays lit. */}
        <Animated.View entering={FadeInDown.delay(50).duration(450)} style={s.hero}>
          <View style={s.heroSkyline} pointerEvents="none">
            <SocietySkyline muted highlight={42} />
          </View>

          <Text style={s.eyebrow}>{today}</Text>
          <Text style={s.greeting}>
            {greeting()},{"\n"}
            <Text style={s.greetingName}>{name}</Text>
          </Text>

          {!!location && (
            <View style={s.placeRow}>
              <View style={s.placeDot} />
              <Text style={s.placeText} numberOfLines={1}>{location}</Text>
            </View>
          )}
        </Animated.View>

        {/* ALERT — the one ink surface with a marigold mark, so urgency reads
            instantly. Present only when someone is actually waiting. */}
        {pendingCount > 0 && (
          <Animated.View entering={FadeInDown.delay(90).duration(400)}>
            <TouchableOpacity
              style={s.alert}
              activeOpacity={0.9}
              onPress={() => router.push("/notifications")}
              accessibilityRole="button"
              accessibilityLabel={`${pendingCount} waiting at the gate. Review and approve.`}
            >
              <View style={s.alertIcon}>
                <Ionicons name="person-add" size={16} color={theme.onHighlight} />
              </View>
              <View style={s.alertBody}>
                <Text style={s.alertTitle}>
                  {pendingCount} {pendingCount > 1 ? "people" : "person"} at the gate
                </Text>
                <Text style={s.alertSub}>Review and approve</Text>
              </View>
              <View style={s.alertCta}>
                <Text style={s.alertCtaText}>Review</Text>
              </View>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* YOUR PLAN — this release's core: what you have, when it renews,
            and anything to pay, with Pay right here. */}
        {subscriptionsEnabled && plan !== undefined && (
          <Animated.View entering={FadeInDown.delay(110).duration(450)} style={s.sectionTight}>
            {plan ? (
              <PlanCard
                plan={plan}
                s={s}
                theme={theme}
                busy={busy}
                onManage={() => router.push("/(tabs)/subscriptions")}
                onPay={(inv) => pay(inv.id, () => payInvoice(inv.id))}
              />
            ) : (
              <TouchableOpacity
                style={s.emptyPlan}
                activeOpacity={0.85}
                onPress={() => router.push("/(tabs)/subscriptions")}
                accessibilityRole="button"
              >
                <View style={[s.chip, { backgroundColor: theme.tints.lilac }]}>
                  <Ionicons name="sparkles-outline" size={18} color={theme.accent} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={s.emptyPlanTitle}>Get help at home</Text>
                  <Text style={s.emptyPlanSub}>Pick a plan and your society assigns a helper.</Text>
                </View>
                <Text style={s.link}>See plans ›</Text>
              </TouchableOpacity>
            )}
          </Animated.View>
        )}

        {/* TODAY'S HELP — the daily core, with the month's tally under it. */}
        {attendanceEnabled && (
          <Animated.View entering={FadeInDown.delay(150).duration(450)} style={s.section}>
            <SectionHeader
              title="Today's help"
              actionLabel="History"
              onAction={() => router.push("/attendance-history")}
            />
            <TodaysHelp />
            {month && <MonthStrip month={month} s={s} theme={theme} onPress={() => router.push("/attendance-history")} />}
          </Animated.View>
        )}

        {/* SHORTCUTS — one row, icon over label. */}
        <Animated.View entering={FadeInDown.delay(190).duration(450)} style={s.section}>
          <SectionHeader title="Shortcuts" />
          <View style={s.shortcuts}>
            {shortcuts.map((q) => (
              <TouchableOpacity
                key={q.label}
                style={s.shortcut}
                activeOpacity={0.7}
                onPress={q.onPress}
                accessibilityRole="button"
                accessibilityLabel={q.badge ? `${q.label}, ${q.badge} unpaid` : q.label}
              >
                <View style={[s.shortcutIcon, { backgroundColor: theme.tints[q.tint] }]}>
                  <Ionicons name={q.icon} size={20} color={theme.text} />
                  {!!q.badge && (
                    <View style={s.shortcutBadge}>
                      <Text style={s.badgeText}>{q.badge}</Text>
                    </View>
                  )}
                </View>
                <Text style={s.shortcutLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {q.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Animated.View>

        {/* Clearance for the floating tab bar + the Ask AI button above it. */}
        <View style={{ height: chatbotEnabled ? 180 : 120 }} />
      </ScrollView>
      {resultView}

      {/* AI ASSISTANT — only when the chatbot module is on. */}
      {chatbotEnabled && (
        <ExpandableFab
          style={{ bottom: insets.bottom + 88 }}
          actions={fabActions}
        />
      )}
    </View>
  );
}

type S = ReturnType<typeof makeStyles>;

const daysLeftCopy = (days: number) =>
  days < 0 ? "ended" : days === 0 ? "last day" : days === 1 ? "1 day left" : `${days} days left`;

/**
 * The resident's current plan: status, how far through the term they are,
 * and what's owed (with Pay inline). Pending-payment plans have placeholder
 * dates, so they get "Starts once paid" instead of a term.
 */
function PlanCard({
  plan,
  s,
  theme,
  busy,
  onManage,
  onPay,
}: {
  plan: any;
  s: S;
  theme: Theme;
  busy: string | null;
  onManage: () => void;
  onPay: (invoice: PendingInvoice) => void;
}) {
  const owed: PendingInvoice | null = plan.pending_invoice ?? null;
  const awaiting = plan.status === "pending_payment";
  const cancelling = (plan.open_requests ?? []).some((r: any) => r.request_type === "cancellation");
  const { endDate, daysRemaining, autoRenew } = resolveRenewalInfo(plan);
  const termDays = Number(plan.plan_duration_days) || null;
  // Time left in the term, as a gauge that empties toward renewal.
  const remaining =
    !awaiting && daysRemaining != null && termDays
      ? Math.min(1, Math.max(0.03, daysRemaining / termDays))
      : null;
  // Admin-made plan names are often slugs ("3BHK_1465_Monthly_Basic").
  const name = (plan.plan?.name || plan.plan_name || "Your plan").replace(/_/g, " ");
  const endLabel = endDate
    ? endDate.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : null;

  const pill = awaiting
    ? { tone: "warning" as const, label: "Awaiting payment" }
    : cancelling
      ? { tone: "neutral" as const, label: "Cancellation requested" }
      : { tone: "success" as const, label: "Active" };

  return (
    <View style={s.planCard}>
      <View style={s.planHead}>
        <Text style={s.overline}>YOUR PLAN</Text>
        <StatusPill tone={pill.tone} label={pill.label} />
      </View>
      <Text style={s.planName} numberOfLines={2}>{name}</Text>

      {awaiting ? (
        <Text style={s.planMeta}>Starts once it&apos;s paid</Text>
      ) : (
        <>
          {remaining != null && (
            <View style={s.track} accessibilityElementsHidden>
              <View
                style={[
                  s.trackFill,
                  { width: `${remaining * 100}%` },
                  daysRemaining != null && daysRemaining <= 5 && { backgroundColor: theme.highlight },
                ]}
              />
            </View>
          )}
          {(endLabel || daysRemaining != null) && (
            <Text style={s.planMeta}>
              {endLabel ? `${cancelling || autoRenew === false ? "Ends" : "Renews"} ${endLabel}` : ""}
              {endLabel && daysRemaining != null ? "  ·  " : ""}
              {daysRemaining != null ? daysLeftCopy(daysRemaining) : ""}
            </Text>
          )}
        </>
      )}

      {owed && (
        <View style={[s.owed, owed.is_overdue && s.owedOverdue]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[s.owedTitle, owed.is_overdue && { color: theme.danger }]}>
              {rupees(owed.total_amount)}
              {owed.is_overdue ? " · overdue" : owed.due_date ? ` · due ${shortDate(owed.due_date)}` : ""}
            </Text>
            <Text style={s.owedSub} numberOfLines={1}>
              {owed.description || `${invoiceTypeLabel(owed.invoice_type)} · ${owed.invoice_number}`}
            </Text>
          </View>
          <PrimaryButton
            title="Pay"
            size="md"
            onPress={() => onPay(owed)}
            loading={busy === owed.id}
            disabled={!!busy && busy !== owed.id}
          />
        </View>
      )}

      <TouchableOpacity
        style={s.planFooter}
        onPress={onManage}
        activeOpacity={0.6}
        accessibilityRole="button"
        accessibilityLabel="Manage your plan"
      >
        <Text style={s.link}>Manage plan</Text>
        <Ionicons name="chevron-forward" size={15} color={theme.accent} />
      </TouchableOpacity>
    </View>
  );
}

/** This month's attendance as one stacked bar; a plain line until anything is marked. */
function MonthStrip({
  month,
  s,
  theme,
  onPress,
}: {
  month: MonthStats;
  s: S;
  theme: Theme;
  onPress: () => void;
}) {
  const marked = month.present + month.late + month.absent;
  return (
    <TouchableOpacity
      style={s.month}
      activeOpacity={0.8}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        marked
          ? `This month: ${month.present} present, ${month.late} late, ${month.absent} absent. Open attendance history.`
          : "This month: nothing marked yet. Open attendance history."
      }
    >
      <View style={s.monthHead}>
        <Text style={s.monthTitle}>This month</Text>
        {marked > 0 && <Text style={s.monthPct}>{month.pct}% present</Text>}
      </View>
      {marked === 0 ? (
        <Text style={s.monthEmpty}>Nothing marked yet. Days fill in here as your help visits.</Text>
      ) : (
        <>
          <View style={s.bar}>
            {month.present > 0 && <View style={{ flex: month.present, backgroundColor: theme.accent }} />}
            {month.late > 0 && <View style={{ flex: month.late, backgroundColor: theme.highlight }} />}
            {month.absent > 0 && <View style={{ flex: month.absent, backgroundColor: theme.danger, opacity: 0.55 }} />}
          </View>
          <View style={s.legend}>
            <Legend s={s} color={theme.accent} label={`Present ${month.present}`} />
            {month.late > 0 && <Legend s={s} color={theme.highlight} label={`Late ${month.late}`} />}
            <Legend s={s} color={theme.danger} label={`Absent ${month.absent}`} faded />
          </View>
        </>
      )}
    </TouchableOpacity>
  );
}

function Legend({ color, label, s, faded }: { color: string; label: string; s: S; faded?: boolean }) {
  return (
    <View style={s.legendItem}>
      <View style={[s.legendDot, { backgroundColor: color }, faded && { opacity: 0.55 }]} />
      <Text style={s.legendText}>{label}</Text>
    </View>
  );
}

/* 8px rhythm throughout. Values below are all multiples of 4/8. */
const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bg },
    scroll: { paddingHorizontal: 20, paddingBottom: 32 },

    /* HEADER */
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 20,
    },
    headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: 10,
      backgroundColor: t.inverse,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    avatarImg: { width: "100%", height: "100%" },
    avatarText: { fontFamily: fonts.bold, fontSize: 14, color: t.onInverse, letterSpacing: 0.3 },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    badge: {
      position: "absolute",
      top: -4,
      right: -4,
      minWidth: 17,
      height: 17,
      borderRadius: 6,
      paddingHorizontal: 3,
      backgroundColor: t.highlight,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: t.bg,
    },
    badgeText: { fontFamily: fonts.extrabold, fontSize: 9, color: t.onHighlight },

    /* HERO */
    hero: {
      backgroundColor: SKYLINE.bg,
      borderRadius: 14,
      paddingHorizontal: 18,
      paddingTop: 18,
      paddingBottom: 20,
      minHeight: 168,
      overflow: "hidden",
    },
    // The skyline at 60%, tucked into the bottom-right corner. Scale works from
    // the centre, so the offsets pull its visual box back to the corner.
    heroSkyline: {
      position: "absolute",
      right: 0,
      bottom: 0,
      transform: [{ translateX: 56 }, { translateY: 50 }, { scale: 0.6 }],
    },
    eyebrow: {
      fontFamily: fonts.semibold,
      fontSize: 10.5,
      letterSpacing: 1.3,
      color: SKYLINE.lavender,
      marginBottom: 10,
    },
    greeting: {
      fontFamily: fonts.light,
      fontSize: 30,
      lineHeight: 35,
      color: SKYLINE.paper,
      letterSpacing: -1,
      maxWidth: "68%",
    },
    greetingName: { fontFamily: fonts.bold, letterSpacing: -1.1 },
    placeRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      marginTop: 14,
      maxWidth: "70%",
    },
    placeDot: { width: 6, height: 6, borderRadius: 1.5, backgroundColor: SKYLINE.marigold },
    placeText: {
      fontFamily: fonts.medium,
      fontSize: 12.5,
      color: "rgba(247,244,238,0.78)",
      flexShrink: 1,
    },

    /* ALERT */
    alert: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: t.inverse,
      borderRadius: 12,
      padding: 14,
      marginTop: 24,
    },
    alertIcon: {
      width: 36,
      height: 36,
      borderRadius: 8,
      backgroundColor: t.highlight,
      alignItems: "center",
      justifyContent: "center",
    },
    alertBody: { flex: 1 },
    alertTitle: {
      fontFamily: fonts.bold,
      fontSize: 15,
      color: t.onInverse,
      letterSpacing: -0.2,
    },
    alertSub: {
      fontFamily: fonts.medium,
      fontSize: 12,
      color: t.onInverse,
      opacity: 0.65,
      marginTop: 2,
    },
    alertCta: {
      paddingHorizontal: 12,
      height: 32,
      borderRadius: 8,
      backgroundColor: t.onInverse,
      alignItems: "center",
      justifyContent: "center",
    },
    alertCtaText: { fontFamily: fonts.bold, fontSize: 12.5, color: t.inverse },

    /* SECTIONS */
    section: { marginTop: 28 },
    sectionTight: { marginTop: 16 },
    overline: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.1, color: t.textTertiary },
    link: { fontFamily: fonts.semibold, fontSize: 13.5, color: t.accent },
    chip: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },

    /* YOUR PLAN */
    planCard: {
      backgroundColor: t.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: t.border,
      padding: 16,
      paddingBottom: 6,
    },
    planHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    planName: {
      fontFamily: fonts.bold,
      fontSize: 21,
      lineHeight: 26,
      letterSpacing: -0.5,
      color: t.text,
      marginTop: 10,
    },
    track: { height: 6, borderRadius: 3, backgroundColor: t.surfaceAlt, marginTop: 14, overflow: "hidden" },
    trackFill: { height: "100%", borderRadius: 3, backgroundColor: t.accent },
    planMeta: { fontFamily: fonts.medium, fontSize: 13, color: t.textSecondary, marginTop: 10 },
    owed: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginTop: 14,
      padding: 12,
      borderRadius: 10,
      backgroundColor: t.highlightTint,
    },
    owedOverdue: { backgroundColor: t.dangerTint },
    owedTitle: { fontFamily: fonts.bold, fontSize: 15, color: t.text },
    owedSub: { fontFamily: fonts.medium, fontSize: 12.5, color: t.textSecondary },
    planFooter: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
      alignSelf: "flex-start",
      paddingVertical: 12,
      marginTop: 2,
    },
    emptyPlan: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: t.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: t.border,
      padding: 16,
    },
    emptyPlanTitle: { fontFamily: fonts.bold, fontSize: 15.5, color: t.text, letterSpacing: -0.2 },
    emptyPlanSub: { fontFamily: fonts.medium, fontSize: 12.5, color: t.textSecondary, lineHeight: 17 },

    /* THIS MONTH */
    month: {
      marginTop: 12,
      backgroundColor: t.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.border,
      padding: 14,
      gap: 10,
    },
    monthHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    monthTitle: { fontFamily: fonts.semibold, fontSize: 14.5, color: t.text },
    monthPct: { fontFamily: fonts.semibold, fontSize: 12.5, color: t.textSecondary },
    monthEmpty: { fontFamily: fonts.medium, fontSize: 13, color: t.textTertiary, lineHeight: 18 },
    bar: { flexDirection: "row", height: 8, borderRadius: 4, overflow: "hidden", gap: 2 },
    legend: { flexDirection: "row", gap: 14 },
    legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
    legendDot: { width: 7, height: 7, borderRadius: 2 },
    legendText: { fontFamily: fonts.medium, fontSize: 12, color: t.textSecondary },

    /* SHORTCUTS */
    shortcuts: { flexDirection: "row", gap: 10 },
    shortcut: {
      flex: 1,
      alignItems: "center",
      gap: 8,
      paddingVertical: 14,
      backgroundColor: t.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.border,
    },
    shortcutIcon: { width: 42, height: 42, borderRadius: 11, alignItems: "center", justifyContent: "center" },
    shortcutBadge: {
      position: "absolute",
      top: -5,
      right: -7,
      minWidth: 18,
      height: 18,
      borderRadius: 6,
      paddingHorizontal: 4,
      backgroundColor: t.highlight,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: t.surface,
    },
    shortcutLabel: { fontFamily: fonts.semibold, fontSize: 12.5, color: t.text, paddingHorizontal: 4 },
  });
