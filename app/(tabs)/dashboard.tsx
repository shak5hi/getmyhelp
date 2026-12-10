import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "../../components/ui/Text";
import { useLanguage } from "../../src/LanguageContext";
import { fonts } from "../../constants/tokens";
import { useTheme } from "../../src/ThemeContext";
import { Theme } from "../../constants/themes";
import TodaysHelp from "../../components/TodaysHelp";
import ThemeToggle from "../../components/ThemeToggle";
import { SectionHeader } from "../../components/ui/SectionHeader";
import SocietySkyline, { SKYLINE } from "../../components/brand/SocietySkyline";
import { resolveRenewalInfo } from "../../src/subscriptionCopy";
import { payInvoice, PendingInvoice } from "../../src/api/billingApi";
import { usePayment } from "../../src/usePayment";
import { useForegroundRefresh } from "../../src/useForegroundRefresh";
import { invoiceTypeLabel, rupees, shortDate } from "../../src/billingCopy";
import { getMySubscriptions } from "../../src/api/subscriptionApi";
import { getPendingApprovals } from "../../src/api/visitorApi";
import { getMyResidence } from "../../src/api/societyApi";
import { prefetchModel } from "../../src/ai/model";
import { getAttendanceHistory } from "../../src/api/attendanceApi";
import { useFeature, useRefreshFeatures } from "../../src/FeatureContext";
import { useNotifications } from "../../src/NotificationContext";
import { MODULES } from "../../src/featureRegistry";

/**
 * Home.
 *
 * Top down: who you are (header), what you have (the plan hero, with anything
 * owed and Pay right on it), how it's going (this month + bills), today's
 * visit, then shortcuts. The gradient hero is the one loud surface; the rest
 * is paper, hairlines and type so the hero keeps its weight.
 */

type MonthStats = { present: number; late: number; absent: number; pct: number };
type Bills = { count: number; total: number; overdue: boolean };

const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

const LAVENDER = SKYLINE.lavender;
const MARIGOLD = SKYLINE.marigold;
const PAPER = SKYLINE.paper;
const HERO_GRADIENT: [string, string, string] = ["#6A35B8", "#3E1E78", "#24123F"];
// On the dusk background the full-strength gradient shouts; ease it down.
const HERO_GRADIENT_DARK: [string, string, string] = ["#4E3488", "#33255A", "#221B33"];
const useHeroGradient = () => (useTheme().theme.mode === "dark" ? HERO_GRADIENT_DARK : HERO_GRADIENT);

export default function DashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const s = useMemo(() => makeStyles(theme), [theme]);
  useLanguage();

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
  // undefined = not loaded yet (a skeleton holds the space), null = no plan.
  const [plan, setPlan] = useState<any | null | undefined>(undefined);
  const [bills, setBills] = useState<Bills>({ count: 0, total: 0, overdue: false });
  const [month, setMonth] = useState<MonthStats | null>(null);

  const load = useCallback(async () => {
    try {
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

      // Login caches only ids; resolve the names (see getMyResidence).
      getMyResidence()
        .then((r) =>
          setLocation(
            [r.societyName, r.towerName, r.flatNumber ? `Flat ${r.flatNumber}` : null].filter(Boolean).join(" · ")
          )
        )
        .catch(() => {});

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
          setPlan(
            subs.find((x) => x.status === "active") ?? subs.find((x) => x.status === "pending_payment") ?? null
          );
          const owed: PendingInvoice[] = subs.map((x) => x.pending_invoice).filter(Boolean);
          setBills({
            count: owed.length,
            total: owed.reduce((n, i) => n + (Number(i.total_amount) || 0), 0),
            overdue: owed.some((i) => i.is_overdue),
          });
        } catch {}
      } else {
        setPlan(null);
        setBills({ count: 0, total: 0, overdue: false });
      }
    } catch {}
  }, [refreshFeatures, visitorsEnabled, subscriptionsEnabled, attendanceEnabled]);

  // Refetch on focus and on return to the app: a payment made elsewhere must show.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );
  useForegroundRefresh(load);

  // Get Ask AI's on-device model onto the phone ahead of time, quietly, on
  // Wi-Fi — so it's ready the first time the resident opens Ask AI.
  useEffect(() => {
    if (chatbotEnabled) prefetchModel();
  }, [chatbotEnabled]);
  const { pay, busy, resultView } = usePayment(load);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const today = new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  const initials = name.trim().split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "?";
  const goPlans = () => router.push("/(tabs)/subscriptions");

  type Shortcut = {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    tint: keyof Theme["tints"];
    onPress: () => void;
  };
  // Four, so they sit in one row. Held-back modules drop out on their own.
  const shortcuts: Shortcut[] = (
    [
      subscriptionsEnabled && { label: "Plans", icon: "layers-outline", tint: "lilac", onPress: goPlans },
      subscriptionsEnabled && { label: "Invoices", icon: "receipt-outline", tint: "marigold", onPress: () => router.push("/invoices") },
      attendanceEnabled && { label: "Attendance", icon: "calendar-clear-outline", tint: "sage", onPress: () => router.push("/attendance-history") },
      visitorsEnabled && { label: "Invite guest", icon: "person-add-outline", tint: "peach", onPress: () => router.push("/visitor/invite") },
      ticketsEnabled && { label: "Raise ticket", icon: "construct-outline", tint: "peach", onPress: () => router.push("/society/create-ticket") },
      communityEnabled && { label: "Community", icon: "chatbubbles-outline", tint: "sage", onPress: () => router.push("/(tabs)/community") },
      { label: "Help", icon: "help-buoy-outline", tint: "peach", onPress: () => router.push("/help") },
    ].filter(Boolean) as Shortcut[]
  ).slice(0, 4);


  const showStats = (attendanceEnabled && !!month) || subscriptionsEnabled;

  return (
    <View style={s.root}>
      <ScrollView
        contentContainerStyle={[s.scroll, { paddingTop: insets.top + 12 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER — you, and the two utilities. */}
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
          <View style={s.hello}>
            <Text style={s.helloSmall} numberOfLines={1}>
              {greeting} · {today}
            </Text>
            <Text style={s.helloName} numberOfLines={1}>
              {name}
            </Text>
          </View>
          <TouchableOpacity
            style={s.iconBtn}
            onPress={() => router.push("/notifications")}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
          >
            <Ionicons name="notifications-outline" size={19} color={theme.text} />
            {unreadCount > 0 && <View style={s.dot} />}
          </TouchableOpacity>
          <ThemeToggle />
        </Animated.View>

        {/* ALERT — only when someone is actually at the gate. */}
        {pendingCount > 0 && (
          <Animated.View entering={FadeInDown.delay(60).duration(400)}>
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
              <View style={{ flex: 1 }}>
                <Text style={s.alertTitle}>
                  {pendingCount} {pendingCount > 1 ? "people" : "person"} at the gate
                </Text>
                <Text style={s.alertSub}>Tap to review and approve</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.onInverse} />
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* HERO — your plan. */}
        <Animated.View entering={FadeInDown.delay(80).duration(450)} style={s.heroWrap}>
          {!subscriptionsEnabled ? (
            <WelcomeHero s={s} location={location} />
          ) : plan === undefined ? (
            <View style={[s.hero, s.heroSkeleton]} />
          ) : plan ? (
            <PlanHero
              plan={plan}
              s={s}
              location={location}
              busy={busy}
              onManage={goPlans}
              onPay={(inv) => pay(inv.id, () => payInvoice(inv.id))}
            />
          ) : (
            <WelcomeHero s={s} location={location} onPlans={goPlans} />
          )}
        </Animated.View>

        {/* AT A GLANCE — this month, and bills. */}
        {showStats && (
          <Animated.View entering={FadeInDown.delay(140).duration(450)} style={s.stats}>
            {attendanceEnabled && month && (
              <MonthTile month={month} s={s} theme={theme} onPress={() => router.push("/attendance-history")} />
            )}
            {subscriptionsEnabled && (
              <BillsTile bills={bills} s={s} theme={theme} onPress={() => router.push("/invoices")} />
            )}
          </Animated.View>
        )}

        {/* TODAY'S HELP */}
        {attendanceEnabled && (
          <Animated.View entering={FadeInDown.delay(190).duration(450)} style={s.section}>
            <SectionHeader title="Today's help" actionLabel="History" onAction={() => router.push("/attendance-history")} />
            <TodaysHelp />
          </Animated.View>
        )}

        {/* SHORTCUTS — icon over label, no boxes. */}
        <Animated.View entering={FadeInDown.delay(240).duration(450)} style={s.section}>
          <SectionHeader title="Shortcuts" />
          <View style={s.shortcuts}>
            {shortcuts.map((q) => (
              <Pressable
                key={q.label}
                onPress={q.onPress}
                accessibilityRole="button"
                accessibilityLabel={q.label}
                style={({ pressed }) => [s.shortcut, pressed && { opacity: 0.6, transform: [{ scale: 0.96 }] }]}
              >
                <View style={[s.shortcutIcon, { backgroundColor: theme.tints[q.tint] }]}>
                  <Ionicons name={q.icon} size={22} color={theme.text} />
                </View>
                <Text style={s.shortcutLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {q.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </Animated.View>

        {/* Clearance for the floating tab bar + the Ask AI button above it. */}
        <View style={{ height: chatbotEnabled ? 170 : 120 }} />
      </ScrollView>
      {/* Paper behind the status bar, so content doesn't scroll under the clock. */}
      <View style={[s.statusBarBg, { height: insets.top }]} pointerEvents="none" />
      {resultView}

      {chatbotEnabled && (
        <Animated.View
          entering={FadeInDown.delay(300).duration(450)}
          style={[s.askFab, { bottom: Math.max(insets.bottom, 12) + 62 + 12 }]}
        >
          <AskAiFab s={s} onPress={() => router.push("/(tabs)/chatbot")} theme={theme} />
        </Animated.View>
      )}

    </View>
  );
}

type S = ReturnType<typeof makeStyles>;

/** Floating entry to Ask AI, the on-device assistant. Compact and bright so it
 *  reads as a button without hiding much of the page behind it. */
const ASK_GRADIENT_LIGHT: [string, string] = ["#8E63E8", "#6A3DCB"];
const ASK_GRADIENT_DARK: [string, string] = ["#A68BE6", "#7E5FCC"];

function AskAiFab({ s, theme, onPress }: { s: S; theme: Theme; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Ask AI. Runs privately on your phone."
      hitSlop={6}
      style={({ pressed }) => [s.askShadow, pressed && { transform: [{ scale: 0.95 }] }]}
    >
      <LinearGradient
        colors={theme.mode === "light" ? ASK_GRADIENT_LIGHT : ASK_GRADIENT_DARK}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.askPill}
      >
        <Ionicons name="sparkles" size={16} color="#FFFFFF" />
        <Text style={s.askTitle}>Ask AI</Text>
      </LinearGradient>
    </Pressable>
  );
}

function LocationChip({ s, location }: { s: S; location: string }) {
  if (!location) return null;
  return (
    <View style={s.locChip}>
      <View style={s.locDot} />
      <Text style={s.locText} numberOfLines={1}>
        {location}
      </Text>
    </View>
  );
}

/**
 * The resident's plan on the brand gradient: name, term, a ring of days left,
 * and anything owed with Pay on the card itself.
 */
function PlanHero({
  plan,
  s,
  location,
  busy,
  onManage,
  onPay,
}: {
  plan: any;
  s: S;
  location: string;
  busy: string | null;
  onManage: () => void;
  onPay: (invoice: PendingInvoice) => void;
}) {
  const owed: PendingInvoice | null = plan.pending_invoice ?? null;
  const awaiting = plan.status === "pending_payment";
  const cancelling = (plan.open_requests ?? []).some((r: any) => r.request_type === "cancellation");
  const { endDate, daysRemaining, autoRenew } = resolveRenewalInfo(plan);
  const termDays = Number(plan.plan_duration_days) || 30;
  const days = Math.max(0, daysRemaining ?? 0);
  // Admin-made plan names are often slugs ("3BHK_1465_Monthly_Basic").
  const name = (plan.plan?.name || plan.plan_name || "Your plan").replace(/_/g, " ");
  const endLabel = endDate
    ? endDate.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : null;
  const status = awaiting ? "Awaiting payment" : cancelling ? "Cancellation requested" : "Active";
  const gradient = useHeroGradient();

  return (
    <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
      <View style={s.glow} pointerEvents="none" />
      <View style={s.heroTop}>
        <LocationChip s={s} location={location} />
        <View style={[s.statusChip, awaiting && s.statusChipWarn]}>
          <View style={[s.statusDot, { backgroundColor: awaiting ? MARIGOLD : cancelling ? LAVENDER : "#7EE0A1" }]} />
          <Text style={s.statusText}>{status}</Text>
        </View>
      </View>

      <View style={s.heroMain}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={s.heroOverline}>YOUR PLAN</Text>
          <Text style={s.heroTitle} numberOfLines={2}>
            {name}
          </Text>
          <Text style={s.heroMeta}>
            {awaiting
              ? "Starts once it's paid"
              : endLabel
                ? `${cancelling || autoRenew === false ? "Ends" : "Renews"} ${endLabel}`
                : "Active now"}
          </Text>
        </View>
        {awaiting ? (
          <View style={s.waitBadge}>
            <Ionicons name="hourglass-outline" size={28} color={MARIGOLD} />
          </View>
        ) : daysRemaining != null ? (
          <DaysRing value={Math.min(1, days / termDays)} days={days} warn={days <= 5} />
        ) : null}
      </View>

      {owed && (
        <View style={s.owed}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.owedAmount}>{rupees(owed.total_amount)}</Text>
            <Text style={[s.owedSub, owed.is_overdue && { color: "#FFB4A8" }]} numberOfLines={1}>
              {owed.is_overdue
                ? "Overdue · pay now to keep your help"
                : owed.due_date
                  ? `Due ${shortDate(owed.due_date)} · ${invoiceTypeLabel(owed.invoice_type)}`
                  : owed.description || invoiceTypeLabel(owed.invoice_type)}
            </Text>
          </View>
          <Pressable
            onPress={() => onPay(owed)}
            disabled={!!busy}
            accessibilityRole="button"
            accessibilityLabel={`Pay ${rupees(owed.total_amount)}`}
            style={({ pressed }) => [s.payBtn, (pressed || (!!busy && busy !== owed.id)) && { opacity: 0.7 }]}
          >
            {busy === owed.id ? (
              <ActivityIndicator size="small" color={SKYLINE.bg} />
            ) : (
              <>
                <Text style={s.payText}>Pay now</Text>
                <Ionicons name="arrow-forward" size={16} color={SKYLINE.bg} />
              </>
            )}
          </Pressable>
        </View>
      )}

      <Pressable
        onPress={onManage}
        accessibilityRole="button"
        accessibilityLabel="Manage your plan"
        style={({ pressed }) => [s.heroLink, pressed && { opacity: 0.6 }]}
        hitSlop={8}
      >
        <Text style={s.heroLinkText}>Manage plan</Text>
        <Ionicons name="arrow-forward" size={15} color={LAVENDER} />
      </Pressable>
    </LinearGradient>
  );
}

/** No plan yet (or plans are off): the skyline, a welcome, and the way in. */
function WelcomeHero({ s, location, onPlans }: { s: S; location: string; onPlans?: () => void }) {
  const gradient = useHeroGradient();
  return (
    <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.hero, { minHeight: 200 }]}>
      <View style={s.heroSkyline} pointerEvents="none">
        <SocietySkyline muted highlight={42} />
      </View>
      <LocationChip s={s} location={location} />
      <Text style={[s.heroTitle, { marginTop: 18, maxWidth: "62%" }]}>
        {onPlans ? "Get trusted help at home" : "Welcome home"}
      </Text>
      <Text style={[s.heroMeta, { maxWidth: "60%", marginTop: 6 }]}>
        {onPlans ? "Pick a plan and your society assigns a helper." : "Everything for your flat, in one place."}
      </Text>
      {onPlans && (
        <Pressable
          onPress={onPlans}
          accessibilityRole="button"
          style={({ pressed }) => [s.payBtn, { alignSelf: "flex-start", marginTop: 18 }, pressed && { opacity: 0.7 }]}
        >
          <Text style={s.payText}>See plans</Text>
          <Ionicons name="arrow-forward" size={16} color={SKYLINE.bg} />
        </Pressable>
      )}
    </LinearGradient>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Days left in the term as a ring that fills in on mount. */
function DaysRing({ value, days, warn }: { value: number; days: number; warn: boolean }) {
  const size = 96;
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(Math.max(0.02, value), { duration: 1000, easing: Easing.out(Easing.cubic) });
  }, [value, p]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - p.value) }));
  return (
    <View
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
      accessible
      accessibilityLabel={`${days} ${days === 1 ? "day" : "days"} left`}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.14)" strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={warn ? MARIGOLD : LAVENDER}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          animatedProps={animatedProps}
          fill="none"
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <Text style={ringStyles.num}>{days}</Text>
      <Text style={ringStyles.unit}>{days === 1 ? "day left" : "days left"}</Text>
    </View>
  );
}

const ringStyles = StyleSheet.create({
  num: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 30, color: PAPER, letterSpacing: -1 },
  unit: { fontFamily: fonts.semibold, fontSize: 10.5, color: "rgba(247,244,238,0.7)", letterSpacing: 0.3 },
});

/** This month's attendance: the headline number and a slim stacked bar. */
function MonthTile({ month, s, theme, onPress }: { month: MonthStats; s: S; theme: Theme; onPress: () => void }) {
  const marked = month.present + month.late + month.absent;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        marked
          ? `This month: ${month.pct}% present. ${month.present} present, ${month.late} late, ${month.absent} absent.`
          : "This month: nothing marked yet."
      }
      style={({ pressed }) => [s.tile, pressed && s.tilePressed]}
    >
      <View style={s.tileHead}>
        <View style={[s.tileIcon, { backgroundColor: theme.tints.sage }]}>
          <Ionicons name="calendar-clear-outline" size={16} color={theme.success} />
        </View>
        <Text style={s.tileLabel}>This month</Text>
      </View>
      {marked === 0 ? (
        <>
          <Text style={[s.tileValue, { color: theme.textTertiary }]}>—</Text>
          <Text style={s.tileSub}>Nothing marked yet</Text>
        </>
      ) : (
        <>
          <Text style={s.tileValue}>
            {month.pct}
            <Text style={s.tileValueUnit}>%</Text>
          </Text>
          <View style={s.bar}>
            {month.present > 0 && <View style={{ flex: month.present, backgroundColor: theme.success }} />}
            {month.late > 0 && <View style={{ flex: month.late, backgroundColor: theme.highlight }} />}
            {month.absent > 0 && <View style={{ flex: month.absent, backgroundColor: theme.danger }} />}
          </View>
          <Text style={s.tileSub} numberOfLines={1}>
            {month.present} present{month.late ? ` · ${month.late} late` : ""}
            {month.absent ? ` · ${month.absent} absent` : ""}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/** What's owed across plans, or a calm "all paid". */
function BillsTile({ bills, s, theme, onPress }: { bills: Bills; s: S; theme: Theme; onPress: () => void }) {
  const due = bills.count > 0;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={due ? `${bills.count} unpaid, ${rupees(bills.total)}. Open invoices.` : "All bills paid. Open invoices."}
      style={({ pressed }) => [s.tile, pressed && s.tilePressed]}
    >
      <View style={s.tileHead}>
        <View style={[s.tileIcon, { backgroundColor: due ? theme.tints.marigold : theme.tints.lilac }]}>
          <Ionicons name="receipt-outline" size={16} color={due ? theme.warning : theme.accent} />
        </View>
        <Text style={s.tileLabel}>Bills</Text>
      </View>
      {due ? (
        <>
          <Text style={s.tileValue} numberOfLines={1} adjustsFontSizeToFit>
            {rupees(bills.total)}
          </Text>
          <Text style={[s.tileSub, { color: bills.overdue ? theme.danger : theme.warning }]}>
            {bills.overdue ? "Overdue" : bills.count === 1 ? "1 bill due" : `${bills.count} bills due`}
          </Text>
        </>
      ) : (
        <>
          <View style={s.paidRow}>
            <Ionicons name="checkmark-circle" size={24} color={theme.success} />
            <Text style={s.paidText}>All paid</Text>
          </View>
          <Text style={s.tileSub}>See invoices & receipts</Text>
        </>
      )}
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bg },
    statusBarBg: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: t.bg },
    scroll: { paddingHorizontal: 20, paddingBottom: 32 },

    /* HEADER */
    header: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 20 },
    avatar: {
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: t.accent,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    avatarImg: { width: "100%", height: "100%" },
    avatarText: { fontFamily: fonts.bold, fontSize: 17, color: t.onAccent },
    hello: { flex: 1, marginLeft: 2 },
    helloSmall: { fontFamily: fonts.medium, fontSize: 13, color: t.textTertiary },
    helloName: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 27, color: t.text, letterSpacing: -0.6 },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    dot: {
      position: "absolute",
      top: 9,
      right: 10,
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: t.highlight,
      borderWidth: 1.5,
      borderColor: t.surface,
    },

    /* ALERT */
    alert: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: t.inverse,
      borderRadius: 16,
      padding: 14,
      marginBottom: 14,
    },
    alertIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: t.highlight,
      alignItems: "center",
      justifyContent: "center",
    },
    alertTitle: { fontFamily: fonts.bold, fontSize: 15, color: t.onInverse },
    alertSub: { fontFamily: fonts.medium, fontSize: 12, color: t.onInverse, opacity: 0.65, marginTop: 2 },

    /* HERO */
    heroWrap: { borderRadius: 22, ...(t.heroShadow as object) },
    hero: { borderRadius: 22, padding: 18, overflow: "hidden" },
    heroSkeleton: { height: 210, backgroundColor: t.surfaceAlt },
    glow: {
      position: "absolute",
      bottom: -120,
      left: -90,
      width: 260,
      height: 260,
      borderRadius: 130,
      backgroundColor: "rgba(201,182,242,0.08)",
    },
    heroSkyline: {
      position: "absolute",
      right: 0,
      bottom: 0,
      transform: [{ translateX: 50 }, { translateY: 46 }, { scale: 0.62 }],
    },
    heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    locChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      flexShrink: 1,
      alignSelf: "flex-start",
      paddingHorizontal: 10,
      height: 28,
      borderRadius: 14,
      backgroundColor: "rgba(255,255,255,0.10)",
    },
    locDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: MARIGOLD },
    locText: { fontFamily: fonts.semibold, fontSize: 12, color: "rgba(247,244,238,0.85)", flexShrink: 1 },
    statusChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      height: 28,
      borderRadius: 14,
      backgroundColor: "rgba(255,255,255,0.10)",
    },
    statusChipWarn: { backgroundColor: "rgba(242,179,61,0.18)" },
    statusDot: { width: 7, height: 7, borderRadius: 4 },
    statusText: { fontFamily: fonts.semibold, fontSize: 12, color: PAPER },
    heroMain: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 20 },
    heroOverline: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.4, color: LAVENDER },
    heroTitle: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 29, letterSpacing: -0.7, color: PAPER },
    heroMeta: { fontFamily: fonts.medium, fontSize: 13.5, color: "rgba(247,244,238,0.72)" },
    waitBadge: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: "rgba(242,179,61,0.14)",
      alignItems: "center",
      justifyContent: "center",
    },
    owed: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginTop: 18,
      padding: 12,
      paddingLeft: 14,
      borderRadius: 16,
      backgroundColor: "rgba(255,255,255,0.10)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.12)",
    },
    owedAmount: { fontFamily: fonts.bold, fontSize: 19, color: PAPER, letterSpacing: -0.4 },
    owedSub: { fontFamily: fonts.medium, fontSize: 12, color: "rgba(247,244,238,0.7)" },
    payBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      height: 42,
      minWidth: 108,
      paddingHorizontal: 16,
      borderRadius: 21,
      backgroundColor: PAPER,
    },
    payText: { fontFamily: fonts.bold, fontSize: 14.5, color: SKYLINE.bg },
    heroLink: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: 16 },
    heroLinkText: { fontFamily: fonts.semibold, fontSize: 14, color: LAVENDER },

    /* STATS */
    stats: { flexDirection: "row", gap: 12, marginTop: 14 },
    tile: {
      flex: 1,
      backgroundColor: t.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.border,
      padding: 14,
      gap: 8,
      minHeight: 132,
    },
    tilePressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
    tileHead: { flexDirection: "row", alignItems: "center", gap: 8 },
    tileIcon: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
    tileLabel: { fontFamily: fonts.semibold, fontSize: 13, color: t.textSecondary },
    tileValue: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 33, color: t.text, letterSpacing: -1, marginTop: 4 },
    tileValueUnit: { fontSize: 17, letterSpacing: 0, color: t.textSecondary },
    tileSub: { fontFamily: fonts.medium, fontSize: 12, color: t.textTertiary },
    bar: { flexDirection: "row", height: 6, borderRadius: 3, overflow: "hidden", gap: 2, backgroundColor: t.surfaceAlt },
    paidRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6, marginBottom: 2 },
    paidText: { fontFamily: fonts.bold, fontSize: 20, color: t.text, letterSpacing: -0.5 },

    /* SECTIONS */
    section: { marginTop: 28 },

    /* ASK AI (floating) */
    askFab: { position: "absolute", right: 20 },
    askShadow: {
      borderRadius: 999,
      shadowColor: "#6A3DCB",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: t.mode === "light" ? 0.3 : 0.4,
      shadowRadius: 12,
      elevation: 7,
    },
    askPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      height: 44,
      paddingHorizontal: 16,
      borderRadius: 999,
    },
    askTitle: { fontFamily: fonts.displayBold, fontSize: 14, color: "#FFFFFF", letterSpacing: -0.1 },

    /* SHORTCUTS */
    shortcuts: { flexDirection: "row", justifyContent: "space-between" },
    shortcut: { flex: 1, alignItems: "center", gap: 8 },
    shortcutIcon: { width: 58, height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center" },
    shortcutLabel: { fontFamily: fonts.semibold, fontSize: 12.5, color: t.text, paddingHorizontal: 2 },
  });
