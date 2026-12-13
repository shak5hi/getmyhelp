// Side-effect import: registers the FCM background/killed-state handler. It must
// run at module load, before any component mounts.
import "../src/pushBackground";
import { Ionicons } from "@expo/vector-icons";
import { fonts } from "../constants/tokens";
import { useFonts } from "expo-font";
import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Text } from "../components/ui/Text";
import { setUnauthorizedHandler } from "../src/api/client";
import { initPushListeners, registerForPush } from "../src/push";
import { usePushNotifications } from "../hooks/usePushNotifications";
import {
  HankenGrotesk_300Light,
  HankenGrotesk_400Regular,
  HankenGrotesk_500Medium,
  HankenGrotesk_600SemiBold,
  HankenGrotesk_700Bold,
  HankenGrotesk_800ExtraBold,
} from "@expo-google-fonts/hanken-grotesk";
import { LanguageProvider } from "../src/LanguageContext";
import { useT } from "../src/useT";
import { NotificationProvider, useNotifications } from "../src/NotificationContext";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { ThemeProvider, useTheme } from "../src/ThemeContext";
import { FeatureProvider } from "../src/FeatureContext";
import VisitorApprovalModal from "../components/visitor/VisitorApprovalModal";
import BrandSplash from "../components/BrandSplash";
import ErrorBoundary from "../components/ErrorBoundary";
import OfflineBanner from "../components/OfflineBanner";
import AppAlertHost from "../components/ui/AppAlertHost";
import { initSentry, reportError, wrapRoot } from "../src/sentry";
import { ForceUpdate } from "../components/ui/ForceUpdate";
import * as SplashScreen from "expo-splash-screen";

// Start crash reporting before anything renders. No-op until a DSN is set.
initSentry();
SplashScreen.preventAutoHideAsync();

function ThemedStatusBar() {
  const { theme } = useTheme();
  return <StatusBar style={theme.mode === "dark" ? "light" : "dark"} />;
}

function NotificationBell() {
  const router = useRouter();
  const { theme } = useTheme();
  const { unreadCount } = useNotifications();
  const t = useT();
  return (
    <TouchableOpacity
      style={[styles.headerBubble, { marginRight: 16, borderColor: theme.border, backgroundColor: theme.surface }]}
      onPress={() => router.push("/notifications")}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={unreadCount > 0 ? t("common.notificationsUnread", { count: unreadCount }) : t("common.notifications")}
    >
      <Ionicons name="notifications-outline" size={19} color={theme.textSecondary} />
      {unreadCount > 0 && (
        <View style={[styles.badge, { backgroundColor: theme.danger, borderColor: theme.bg }]}>
          <Text style={styles.badgeText}>
            {unreadCount > 99 ? "99+" : unreadCount}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

// Onboarding steps draw their own frame (components/brand/OnboardingShell), and
// change without a slide: the society panel stays put, only the card moves.
const ONBOARDING = { headerShown: false, animation: "none" } as const;

function RootNavigator() {
  const router = useRouter();
  const { theme } = useTheme();
  const t = useT();

  // OS-level push notifications (FCM): register the device token + handle taps.
  usePushNotifications();

  // App-wide session-expiry guard: any API 401 clears the session and bounces
  // the user back to the login flow instead of leaving a silently-blank screen.
  useEffect(() => {
    setUnauthorizedHandler(() => router.replace("/phone"));
    return () => setUnauthorizedHandler(null);
  }, [router]);

  // Push: re-register this device on every launch (the POST is idempotent and
  // refreshes last_seen_at) and listen for token rotation + notification taps.
  // No-ops when logged out, when push is switched off, or for guards.
  useEffect(() => {
    registerForPush();
    return initPushListeners();
  }, []);

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerTitleAlign: "center",

        // The bar matches the page so a pushed screen reads as one surface,
        // not a white strip on lilac paper.
        headerStyle: { backgroundColor: theme.bg },
        headerTintColor: theme.text,
        headerTitleStyle: { color: theme.text, fontFamily: fonts.displayBold, fontSize: 16 },
        contentStyle: { backgroundColor: theme.bg },

        headerTitle: "GetMyHelp",
        headerBackVisible: false,

        // The whole 40pt bubble is the target. It used to be just the icon glyph.
        headerLeft: () => (
          <TouchableOpacity
            style={[styles.headerBubble, { marginLeft: 16, borderColor: theme.border, backgroundColor: theme.surface }]}
            onPress={() => router.back()}
            activeOpacity={0.7}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t("common.goBack")}
          >
            <Ionicons name="chevron-back" size={19} color={theme.text} style={{ marginLeft: -2 }} />
          </TouchableOpacity>
        ),

        headerRight: () => <NotificationBell />,
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="phone" options={ONBOARDING} />
      <Stack.Screen name="otp" options={ONBOARDING} />
      <Stack.Screen name="location" options={ONBOARDING} />
      <Stack.Screen name="society-detected" options={ONBOARDING} />
      <Stack.Screen name="tower" options={ONBOARDING} />
      <Stack.Screen name="manual-location" options={ONBOARDING} />
      <Stack.Screen name="assignment-details" options={{ headerTitle: t("common.titleAssignment") }} />
      <Stack.Screen name="attendance-history" options={{ headerTitle: t("common.titleAttendance") }} />
      <Stack.Screen name="notifications" options={{ headerTitle: t("common.titleNotifications") }} />
      <Stack.Screen name="help" options={{ headerTitle: t("common.titleHelp") }} />
      {/* Terms / Privacy: also opened signed out, so no notification bell. */}
      <Stack.Screen name="legal" options={{ headerTitle: "Terms", headerRight: () => null }} />
      <Stack.Screen name="invoices/index" options={{ headerTitle: t("common.titleInvoices") }} />
      <Stack.Screen name="invoices/[id]" options={{ headerTitle: t("common.titleInvoice") }} />
      <Stack.Screen name="community/announcement-detail" options={{ headerTitle: t("common.titleAnnouncement") }} />
      <Stack.Screen name="community/forum-thread" options={{ headerTitle: t("common.titleDiscussion") }} />
      <Stack.Screen name="community/create-post" options={{ headerTitle: t("common.titleNewPost") }} />
      <Stack.Screen name="society/create-ticket" options={{ headerTitle: t("common.titleNewTicket") }} />
      <Stack.Screen name="society/ticket-details" options={{ headerTitle: t("common.titleTicket") }} />
      <Stack.Screen name="(guard-tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="visitor/pending-approval" options={{ headerTitle: t("common.titleVisitorApproval") }} />
      <Stack.Screen name="visitor/exit-entry" options={{ headerTitle: t("common.titleExitVisitor") }} />
      <Stack.Screen name="visitor/visitor-history" options={{ headerTitle: t("common.titleVisitorHistory") }} />
      <Stack.Screen name="visitor/invite" options={{ headerTitle: t("common.titleInvite") }} />
      <Stack.Screen name="visitor/qr-invite-list" options={{ headerTitle: "QR Invites" }} />
      <Stack.Screen name="visitor/qr-invite-detail" options={{ headerTitle: "QR Invite" }} />
      <Stack.Screen name="visitor/otp-invite-list" options={{ headerTitle: "OTP Invites" }} />
      <Stack.Screen name="visitor/otp-invite-detail" options={{ headerTitle: "OTP Invite" }} />
      <Stack.Screen name="visitor/resident-detail" options={{ headerTitle: t("common.titleVisitor") }} />
    </Stack>
  );
}

function RootLayout() {
  const [splashDone, setSplashDone] = useState(false);
  const [fontsLoaded] = useFonts({
    "Newsreader-Regular": require("../assets/fonts/Newsreader-Regular.ttf"),
    "Newsreader-SemiBold": require("../assets/fonts/Newsreader-SemiBold.ttf"),
    "Newsreader-Bold": require("../assets/fonts/Newsreader_60pt-Bold.ttf"),
    HankenGrotesk_300Light,
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    HankenGrotesk_700Bold,
    HankenGrotesk_800ExtraBold,
  });

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  // Global default typeface removed.
  // Replaced with custom wrapper components in components/ui/Text.tsx

  return (
    // Outermost on purpose: it must be able to catch a render failure in any
    // provider below it, so it cannot live inside them. onError forwards the
    // caught exception to Sentry (a no-op until a DSN is configured).
    <ErrorBoundary
      onError={(error, info) => reportError(error, { componentStack: info.componentStack })}
    >
    <ThemeProvider>
    <SafeAreaProvider>
      <LanguageProvider>
        <FeatureProvider>
          <NotificationProvider>
            <ThemedStatusBar />
            <VisitorApprovalModal />
            {/* Blocks the app behind an "Update now" screen when GET /app/version
                reports this build is below the minimum. Fails open. */}
            <ForceUpdate>
              <RootNavigator />
            </ForceUpdate>
            <OfflineBanner />
            {/* In-app dialogs for appAlert(): above every screen and modal. */}
            <AppAlertHost />
            {!splashDone && <BrandSplash onDone={() => setSplashDone(true)} />}
          </NotificationProvider>
        </FeatureProvider>
      </LanguageProvider>
    </SafeAreaProvider>
    </ThemeProvider>
    </ErrorBoundary>
  );
}

// Wrap so native crashes and unhandled JS errors reach Sentry. Passthrough until
// a DSN is configured.
export default wrapRoot(RootLayout);

const styles = StyleSheet.create({
  // Same shape as the dashboard's icon buttons.
  headerBubble: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  badge: {
    position: "absolute",
    top: -3,
    right: -3,
    borderWidth: 2,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 3,
  },
  badgeText: {
    fontSize: 9,
    fontFamily: fonts.displayBold,
    color: "#fff",
  },
});
