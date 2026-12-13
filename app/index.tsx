import { Ionicons } from "@expo/vector-icons";
import { View, Pressable, Modal, ActivityIndicator } from "react-native";
import Animated, { FadeInDown, FadeIn } from "react-native-reanimated";
import { StatusBar } from "expo-status-bar";
import { useIsFocused } from "@react-navigation/native";
import SocietySkyline, { SKYLINE } from "../components/brand/SocietySkyline";
import { setHeroPanelHeight } from "../components/brand/OnboardingShell";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "../components/ui/Text";
import { useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { makeHomeStyles, landing } from "../styles/home.styles";
import { useTheme } from "../src/ThemeContext";
import { useRouter } from "expo-router";
import { getToken } from "../src/api/tokenStore";
import { useT } from "../src/useT";
import { useLanguage } from "../src/LanguageContext";
import { apiGet } from "../src/api/client";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिंदी" },
];

export default function HomeScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const styles = useMemo(() => makeHomeStyles(theme), [theme]);
  const t = useT();
  const { setLanguage } = useLanguage();
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [sessionChecking, setSessionChecking] = useState(true);
  const insets = useSafeAreaInsets();

  // The top of this screen is purple-deep: light status-bar icons while it is
  // the focused screen. Unmounting the <StatusBar> hands control back.
  const focused = useIsFocused();

  // 🔹 Check for existing session and onboarding status
  useEffect(() => {
    const checkAuth = async () => {
      // 1. Language Check
      const lang = await AsyncStorage.getItem("LANGUAGE");
      if (!lang) {
        setShowLanguageModal(true);
      }

      // 2. Session Check
      const token = await getToken();
      if (token) {
        try {
          // apiGet injects auth header, applies 20s timeout, and handles 401 session expiry.
          const profileResponse = await apiGet("/customer/profile");
          const profile = profileResponse?.data || profileResponse;

          const hasSociety = profile?.society_id || profile?.societyId;
          const hasTower = profile?.tower_id || profile?.towerId || profile?.flat_number || profile?.flatNumber;

          if (profile && hasSociety && hasTower) {

            // Pre-populate storage
            await AsyncStorage.setItem("selected_society_id", String(hasSociety));
            if (profile.tower_id || profile.towerId) await AsyncStorage.setItem("selected_tower_id", String(profile.tower_id || profile.towerId));
            if (profile.flat_number || profile.flatNumber) await AsyncStorage.setItem("flat_number", String(profile.flat_number || profile.flatNumber));
            if (profile.user_role) await AsyncStorage.setItem("user_role", String(profile.user_role));

            const userRole = profile.user_role ?? await AsyncStorage.getItem("user_role");
            if (userRole === "guard") {
              router.replace("/(guard-tabs)/visitor-list");
            } else {
              router.replace("/(tabs)/dashboard");
            }
            return;
          }
        } catch (e) {
          console.warn("Session check failed", e);
        }
      }
      // Only reached when we are NOT redirecting — the redirect paths above
      // return early, so the landing page never flashes behind a replace().
      setSessionChecking(false);
    };
    checkAuth();
  }, []);

  // Through LanguageContext, so the choice carries into the app after sign-in.
  const selectLanguage = async (code: string) => {
    await setLanguage(code);
    setShowLanguageModal(false);
  };

  if (sessionChecking) {
    // Same purple as the splash, so the session check never flashes a new colour.
    return (
      <View style={[styles.container, { backgroundColor: SKYLINE.bg, justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="small" color={landing.marigold} />
      </View>
    );
  }

  // The bubbles arrive just after the launch splash has faded.
  const AFTER_SPLASH = 1300;

  return (
    <View style={styles.container}>
      {focused && <StatusBar style="light" />}
      {/* THE SOCIETY — the splash's last frame, now with a morning's story on it. */}
      <View
        style={[styles.panel, { paddingTop: insets.top }]}
        onLayout={(e) => setHeroPanelHeight(e.nativeEvent.layout.height)}
      >
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <Text style={styles.brandWord}>{t("appName")}</Text>
            <View style={styles.brandDot} />
          </View>

          <Pressable
            onPress={() => setShowLanguageModal(true)}
            style={({ pressed }) => [styles.langBtn, pressed && { opacity: 0.6 }]}
            accessibilityRole="button"
            accessibilityLabel={t("signin.changeLanguage")}
            hitSlop={8}
          >
            <Ionicons name="globe-outline" size={14} color={landing.paper} />
            <Text style={styles.langBtnText}>
              {t.lang === "hi" ? "हिंदी" : "EN"}
            </Text>
          </Pressable>
        </View>

        {/* 7am: the usual message — then the answer GetMyHelp makes possible. */}
        <View style={styles.chat}>
          <Animated.View entering={FadeInDown.delay(AFTER_SPLASH).duration(500)} style={styles.bubbleIn}>
            <Text style={styles.bubbleInText}>{t("chatAsk")}</Text>
            <Text style={styles.bubbleTime}>7:02 AM</Text>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(AFTER_SPLASH + 700).duration(500)} style={styles.bubbleOut}>
            <Ionicons name="checkmark-circle" size={16} color={landing.onMarigold} />
            <Text style={styles.bubbleOutText}>{t("chatReply")}</Text>
          </Animated.View>
        </View>

        <View style={styles.skyline}>
          <SocietySkyline />
        </View>
      </View>

      <Modal visible={showLanguageModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Choose language</Text>
            <Text style={styles.modalSub}>भाषा चुनें</Text>
            {LANGUAGES.map((lang) => {
              const active = t.lang === lang.code;
              return (
                <Pressable
                  key={lang.code}
                  onPress={() => selectLanguage(lang.code)}
                  style={({ pressed }) => [
                    styles.modalOption,
                    active && styles.modalOptionActive,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Text style={styles.modalOptionText}>{lang.label}</Text>
                  {active && <Ionicons name="checkmark" size={18} color={landing.purple} />}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* THE PROMISE */}
      <Animated.View
        entering={FadeIn.duration(400)}
        style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}
      >
        <Text style={styles.headlineLine}>{t("landingLine1")}</Text>
        <Text style={styles.headlineAccent}>{t("landingLine2")}</Text>
        <Text style={styles.sub}>{t("landingSub")}</Text>

        <Pressable
          onPress={() => router.push("/phone")}
          style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
          accessibilityRole="button"
          accessibilityLabel={(t("getStarted"))}
        >
          <Text style={styles.ctaText}>{t("getStarted")}</Text>
          <View style={styles.ctaArrow}>
            <Ionicons name="arrow-forward" size={17} color={landing.marigold} />
          </View>
        </Pressable>

        <Text style={styles.terms}>
          {t("termsNote")}{" "}
          <Text style={styles.termsLink} onPress={() => router.push("/legal?doc=terms")} accessibilityRole="link">
            {t("terms")}
          </Text>{" "}
          {t("termsAnd")}{" "}
          <Text style={styles.termsLink} onPress={() => router.push("/legal?doc=privacy")} accessibilityRole="link">
            {t("privacy")}
          </Text>
          {t("termsTail") ? ` ${t("termsTail")}` : ""}
        </Text>
      </Animated.View>
    </View>
  );
}
