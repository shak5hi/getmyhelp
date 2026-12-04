import { Ionicons } from "@expo/vector-icons";
import { Image, View, Pressable, Modal, ActivityIndicator } from "react-native";
import Animated, { FadeInDown, FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "../components/ui/Text";
import { useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n from "../src/i18n";
import { makeHomeStyles, landing } from "../styles/home.styles";
import { useTheme } from "../src/ThemeContext";
import { useRouter } from "expo-router";
import { getToken } from "../src/api/tokenStore";
import { apiGet } from "../src/api/client";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिंदी" },
];

export default function HomeScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const styles = useMemo(() => makeHomeStyles(theme), [theme]);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [sessionChecking, setSessionChecking] = useState(true);
  const insets = useSafeAreaInsets();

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

  const selectLanguage = async (code: string) => {
    i18n.locale = code;
    await AsyncStorage.setItem("LANGUAGE", code);
    setShowLanguageModal(false);
  };

  if (sessionChecking) {
    // Same paper as the splash, so the session check never flashes a new colour.
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="small" color={landing.purple} />
      </View>
    );
  }

  // Attendance for the demo month: 22 of 26 days. Drawn as discrete segments —
  // a day is a day, so the bar counts rather than fills.
  const SEGMENTS = 13;
  const filled = Math.round((22 / 26) * SEGMENTS);

  return (
    <View style={styles.container}>
      <View style={[styles.content, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        {/* TOP BAR — wordmark left, language right. */}
        <Animated.View entering={FadeIn.duration(500)} style={styles.topBar}>
          <View style={styles.brandRow}>
            <Image
              source={require("../assets/images/logo-mark.png")}
              style={styles.brandLogo}
              resizeMode="contain"
            />
            <Text style={styles.brandWord}>{i18n.t("appName")}</Text>
          </View>

          <Pressable
            onPress={() => setShowLanguageModal(true)}
            style={({ pressed }) => [styles.langBtn, pressed && { opacity: 0.6 }]}
            accessibilityRole="button"
            accessibilityLabel="Change language"
            hitSlop={8}
          >
            <Ionicons name="globe-outline" size={14} color={landing.ink} />
            <Text style={styles.langBtnText}>
              {i18n.locale?.startsWith("hi") ? "हिंदी" : "EN"}
            </Text>
          </Pressable>
        </Animated.View>

        <Modal visible={showLanguageModal} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Choose language</Text>
              <Text style={styles.modalSub}>भाषा चुनें</Text>
              {LANGUAGES.map((lang) => {
                const active = i18n.locale?.startsWith(lang.code);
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

        {/* HEADLINE — light sans, then the serif carries the promise. */}
        <Animated.View entering={FadeInDown.delay(80).duration(600)} style={styles.headline}>
          <View style={styles.eyebrowRow}>
            <View style={styles.eyebrowDot} />
            <Text style={styles.eyebrow}>{i18n.t("heroEyebrow")}</Text>
          </View>
          <Text style={styles.headlineLine}>{i18n.t("heroLine1")}</Text>
          <Text style={styles.headlineAccent}>{i18n.t("heroLine2")}</Text>
        </Animated.View>

        {/* THE MOMENT — two quiet cards: today's arrival, and the month adding up. */}
        <View style={styles.stage}>
          <Animated.View entering={FadeInDown.delay(220).duration(650)} style={styles.card}>
            <View style={styles.cardRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{String(i18n.t("heroCardName")).charAt(0)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardName}>{i18n.t("heroCardName")}</Text>
                <Text style={styles.cardMeta}>{i18n.t("heroCardRole")}</Text>
              </View>
              <View style={styles.presentChip}>
                <View style={styles.presentDot} />
                <Text style={styles.presentText}>{i18n.t("heroCardPresent")}</Text>
              </View>
            </View>
            <View style={styles.cardDivider} />
            <View style={styles.cardFoot}>
              <Ionicons name="time-outline" size={14} color={landing.inkSoft} />
              <Text style={styles.cardFootText}>{i18n.t("heroCardBubble")}</Text>
              <Text style={styles.cardFootRight}>{i18n.t("heroCardToday")}</Text>
            </View>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(340).duration(650)} style={[styles.card, styles.cardOffset]}>
            <Text style={styles.statLabel}>{i18n.t("heroCardMid")}</Text>
            <View style={styles.statRow}>
              <Text style={styles.statValue}>22</Text>
              <Text style={styles.statOf}>/ 26</Text>
            </View>
            <View style={styles.segments}>
              {Array.from({ length: SEGMENTS }).map((_, i) => (
                <View key={i} style={[styles.segment, i < filled ? styles.segmentOn : styles.segmentOff]} />
              ))}
            </View>
          </Animated.View>
        </View>

        {/* FOOTER */}
        <Animated.View entering={FadeInDown.delay(460).duration(600)} style={styles.footer}>
          <Text style={styles.tagline}>
            {i18n.t("heroTaglineA")}{"\n"}{i18n.t("heroTaglineB")}
          </Text>

          <Pressable
            onPress={() => router.push("/phone")}
            style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
            accessibilityRole="button"
            accessibilityLabel={String(i18n.t("getStarted"))}
          >
            <Text style={styles.ctaText}>{i18n.t("getStarted")}</Text>
            <Ionicons name="arrow-forward" size={18} color={landing.onMarigold} />
          </Pressable>

          <Text style={styles.terms}>
            {i18n.t("termsNote")}{" "}
            <Text style={styles.termsLink}>{i18n.t("terms")}</Text>
          </Text>
        </Animated.View>
      </View>
    </View>
  );
}
