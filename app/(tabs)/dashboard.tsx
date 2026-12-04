import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useMemo, useState } from "react";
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
import { CardGrid, GridCard } from "../../components/ui/GridCard";
import { SectionHeader } from "../../components/ui/SectionHeader";
import ExpandableFab, { FabAction } from "../../components/ui/ExpandableFab";
import { daysRemainingCopy, resolveRenewalInfo } from "../../src/subscriptionCopy";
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
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);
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
          // Customer-scoped endpoint — this screen previously read an /admin route.
          const sj = await getMySubscriptions();
          const subs = sj?.data?.items ?? [];
          const active = subs.find((x: any) => x.status === "active") || subs[0];
          setDaysRemaining(active ? resolveRenewalInfo(active).daysRemaining : null);
        } catch {}
      } else {
        setDaysRemaining(null);
      }
    } catch {}
  }, [refreshFeatures, visitorsEnabled, subscriptionsEnabled, attendanceEnabled]);

  useEffect(() => {
    load();
  }, [load]);

  const greeting = () => {
    const h = new Date().getHours();
    return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  };
  const today = new Date()
    .toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })
    .replace(",", " ·")
    .toUpperCase();
  const initials = name ? name.trim().split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase() : "?";

  type Quick = {
    label: string;
    hint: string;
    icon: keyof typeof Ionicons.glyphMap;
    tint: keyof Theme["tints"];
    onPress: () => void;
  };
  const quick: Quick[] = [
    visitorsEnabled && { label: "Invite guest", hint: "Pre-approve entry", icon: "person-add-outline", tint: "lilac", onPress: () => router.push("/visitor/invite") },
    ticketsEnabled && { label: "Raise ticket", hint: "Report an issue", icon: "construct-outline", tint: "peach", onPress: () => router.push("/society/create-ticket") },
    communityEnabled && { label: "Community", hint: "Notices & posts", icon: "chatbubbles-outline", tint: "sage", onPress: () => router.push("/(tabs)/community") },
    attendanceEnabled && { label: "Attendance", hint: "Monthly record", icon: "calendar-outline", tint: "marigold", onPress: () => router.push("/attendance-history") },
  ].filter(Boolean) as Quick[];

  // Month tally drawn as segments: one per day of the month so far, grouped
  // present → late → absent → not yet marked. It counts rather than fills.
  const dayOfMonth = new Date().getDate();
  const marked = month ? month.present + month.late + month.absent : 0;
  const segTotal = Math.min(31, Math.max(dayOfMonth, marked));
  const segments = month
    ? Array.from({ length: segTotal }, (_, i) =>
        i < month.present ? "present" : i < month.present + month.late ? "late" : i < marked ? "absent" : "empty"
      )
    : [];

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

        {/* THIS MONTH — the attendance tally at a glance. */}
        {attendanceEnabled && month && (
          <Animated.View entering={FadeInDown.delay(110).duration(450)}>
            <TouchableOpacity
              style={s.stat}
              activeOpacity={0.85}
              onPress={() => router.push("/attendance-history")}
              accessibilityRole="button"
              accessibilityLabel={`This month: ${month.present} days present, ${month.absent} absent. Open attendance history.`}
            >
              <View style={s.statHead}>
                <View style={s.statTitleRow}>
                  <View style={s.statIcon}>
                    <Ionicons name="calendar-clear-outline" size={15} color={theme.text} />
                  </View>
                  <Text style={s.statTitle}>This month</Text>
                </View>
                {marked > 0 && (
                  <View style={s.statChip}>
                    <Text style={s.statChipText}>{month.pct}% present</Text>
                  </View>
                )}
              </View>

              <View style={s.statFigure}>
                <Text style={s.statValue}>{month.present}</Text>
                <Text style={s.statOf}>/ {segTotal} days</Text>
              </View>

              <View style={s.segments}>
                {segments.map((k, i) => (
                  <View
                    key={i}
                    style={[
                      s.segment,
                      k === "present" && { backgroundColor: theme.accent },
                      k === "late" && { backgroundColor: theme.highlight },
                      k === "absent" && { backgroundColor: theme.dangerTint },
                      k === "empty" && s.segmentEmpty,
                    ]}
                  />
                ))}
              </View>

              <View style={s.legend}>
                <Legend color={theme.accent} label={`Present ${month.present}`} s={s} />
                {month.late > 0 && <Legend color={theme.highlight} label={`Late ${month.late}`} s={s} />}
                <Legend color={theme.dangerTint} label={`Absent ${month.absent}`} s={s} />
              </View>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* TODAY'S HELP — the daily core. */}
        {attendanceEnabled && (
          <Animated.View entering={FadeInDown.delay(150).duration(450)} style={s.section}>
            <SectionHeader
              title="Today's help"
              actionLabel="History"
              onAction={() => router.push("/attendance-history")}
            />
            <TodaysHelp />
          </Animated.View>
        )}

        {/* PLAN — a quiet inline notice, not a card. Only when it matters. */}
        {daysRemaining != null && daysRemaining <= 7 && (
          <Animated.View entering={FadeInDown.delay(170).duration(400)}>
            <TouchableOpacity
              style={s.notice}
              activeOpacity={0.7}
              onPress={() => router.push("/(tabs)/subscriptions")}
              accessibilityRole="button"
              accessibilityLabel={`${daysRemainingCopy(daysRemaining)}. Manage subscription.`}
            >
              <View style={s.noticeDot} />
              <Text style={s.noticeText}>{daysRemainingCopy(daysRemaining)}</Text>
              <Ionicons name="chevron-forward" size={14} color={theme.textTertiary} />
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* QUICK ACTIONS — a 2-up grid; each tile gets one quiet tint so the
            grid is scannable by colour without anything shouting. */}
        {quick.length > 0 && (
          <Animated.View entering={FadeInDown.delay(210).duration(450)} style={s.section}>
            <SectionHeader title="Quick actions" />
            <CardGrid>
              {quick.map((q) => (
                <GridCard
                  key={q.label}
                  icon={q.icon}
                  label={q.label}
                  hint={q.hint}
                  tint={theme.tints[q.tint]}
                  onPress={q.onPress}
                />
              ))}
            </CardGrid>
          </Animated.View>
        )}

        {/* Clearance for the floating tab bar + FAB. */}
        <View style={{ height: 120 }} />
      </ScrollView>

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

function Legend({ color, label, s }: { color: string; label: string; s: ReturnType<typeof makeStyles> }) {
  return (
    <View style={s.legendItem}>
      <View style={[s.legendDot, { backgroundColor: color }]} />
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

    /* THIS MONTH */
    stat: {
      marginTop: 24,
      backgroundColor: t.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.border,
      padding: 16,
    },
    statHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    statTitleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    statIcon: {
      width: 30,
      height: 30,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: "center",
      justifyContent: "center",
    },
    statTitle: { fontFamily: fonts.semibold, fontSize: 15, color: t.text, letterSpacing: -0.2 },
    statChip: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: t.inverse,
    },
    statChipText: { fontFamily: fonts.semibold, fontSize: 11, color: t.onInverse },
    statFigure: { flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 14 },
    statValue: {
      fontFamily: fonts.semibold,
      fontSize: 44,
      lineHeight: 50,
      letterSpacing: -1.8,
      color: t.text,
    },
    statOf: { fontFamily: fonts.medium, fontSize: 13.5, color: t.textTertiary },
    segments: { flexDirection: "row", gap: 3, marginTop: 12 },
    segment: { flex: 1, height: 26, borderRadius: 3 },
    segmentEmpty: { borderWidth: 1, borderStyle: "dashed", borderColor: t.border },
    legend: { flexDirection: "row", gap: 14, marginTop: 12 },
    legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
    legendDot: { width: 7, height: 7, borderRadius: 2 },
    legendText: { fontFamily: fonts.medium, fontSize: 12, color: t.textSecondary },

    /* SECTIONS */
    section: { marginTop: 28 },

    /* PLAN NOTICE */
    notice: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 16,
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: 10,
      backgroundColor: t.warningTint,
    },
    noticeDot: {
      width: 6,
      height: 6,
      borderRadius: 1.5,
      backgroundColor: t.warning,
    },
    noticeText: {
      flex: 1,
      fontFamily: fonts.medium,
      fontSize: 13,
      color: t.warning,
    },
  });
