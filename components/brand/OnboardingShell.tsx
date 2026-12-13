import { useEffect, useState } from "react";
import { Keyboard, Platform, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Text } from "../ui/Text";
import { fonts } from "../../constants/tokens";
import SocietySkyline, { SKYLINE } from "./SocietySkyline";
import { useT } from "../../src/useT";
import { useTheme } from "../../src/ThemeContext";

/**
 * The frame every onboarding step lives in: the landing screen's lit society
 * stays on top, and each step is a paper card underneath. Screens change, the
 * place doesn't — so Get Started → phone → OTP → society → tower reads as one
 * continuous flow rather than a stack of pages.
 *
 * The stack transition for these routes is "none": the panel is pixel-identical
 * from step to step, so only the card's content moves. Coming from the landing
 * screen, the panel starts at the landing's height and settles down to compact.
 * When the keyboard opens it tucks away further, leaving the form the room.
 */

// The landing screen reports its panel height here, so the first step can
// start from exactly that height and shrink — the hand-off is a resize, not a cut.
let heroPanelHeight: number | null = null;
export const setHeroPanelHeight = (h: number) => {
  heroPanelHeight = h;
};

const ease = Easing.bezier(0.16, 1, 0.3, 1);
const SKYLINE_H = 230; // natural height of <SocietySkyline /> incl. the water tank
const SMALL = 0.62; // skyline scale once settled

export default function OnboardingShell({
  children,
  showBack = true,
}: {
  children: React.ReactNode;
  showBack?: boolean;
}) {
  const router = useRouter();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const { theme } = useTheme();
  const t = useT();

  // Room for the top bar plus the skyline at SMALL scale, and the card's lip.
  const compact = Math.max(insets.top + 54 + Math.round(SKYLINE_H * SMALL) + 24, Math.round(winH * 0.3));
  const tucked = insets.top + 64;

  const [start] = useState(() => {
    const h = heroPanelHeight ?? compact;
    heroPanelHeight = null; // consume: only the first step animates from the hero
    return h;
  });
  const fromHero = start !== compact;
  const height = useSharedValue(start);
  const skylineFade = useSharedValue(1);
  const k = useSharedValue(fromHero ? 1 : SMALL); // skyline scale

  useEffect(() => {
    if (fromHero) {
      height.value = withTiming(compact, { duration: 520, easing: ease });
      k.value = withTiming(SMALL, { duration: 520, easing: ease });
    }

    const showEvt = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const tuck = () => {
      height.value = withTiming(tucked, { duration: 260, easing: ease });
      skylineFade.value = withTiming(0, { duration: 200 });
    };
    const show = Keyboard.addListener(showEvt, tuck);
    // A step with an autofocused field can open the keyboard before this runs.
    if (Keyboard.isVisible()) tuck();
    const hide = Keyboard.addListener(hideEvt, () => {
      height.value = withTiming(compact, { duration: 300, easing: ease });
      skylineFade.value = withTiming(1, { duration: 300 });
    });
    return () => {
      show.remove();
      hide.remove();
    };
    // Shared values are stable; compact/tucked only change on rotation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compact, tucked]);

  const panelStyle = useAnimatedStyle(() => ({ height: height.value }));
  // Scale works from the centre; the translate keeps the towers' bases planted.
  const skylineStyle = useAnimatedStyle(() => ({
    opacity: skylineFade.value,
    transform: [{ translateY: (SKYLINE_H / 2) * (1 - k.value) }, { scale: k.value }],
  }));

  const canGoBack = showBack && router.canGoBack();

  return (
    <View style={styles.root}>
      {focused && <StatusBar style="light" />}

      <Animated.View style={[styles.panel, panelStyle]}>
        {/* Bottom-anchored: as the panel shrinks the towers settle into it. */}
        <Animated.View style={[styles.skyline, skylineStyle]} pointerEvents="none">
          <SocietySkyline />
        </Animated.View>

        <View style={[styles.topBar, { marginTop: insets.top + 10 }]}>
          {canGoBack ? (
            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel={t("signin.goBack")}
              hitSlop={8}
            >
              <Ionicons name="chevron-back" size={18} color={SKYLINE.paper} />
            </Pressable>
          ) : (
            <View style={styles.backSpacer} />
          )}
          <View style={styles.brandRow}>
            <Text style={styles.brandWord}>GetMyHelp</Text>
            <View style={styles.brandDot} />
          </View>
          <View style={styles.backSpacer} />
        </View>
      </Animated.View>

      <Animated.View
        entering={FadeInDown.duration(420).easing(ease)}
        style={[styles.card, { backgroundColor: theme.bg }]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SKYLINE.bg },
  panel: { backgroundColor: SKYLINE.bg, overflow: "hidden" },
  skyline: { position: "absolute", left: 0, right: 0, bottom: 14, alignItems: "center" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  back: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(247,244,238,0.22)",
    backgroundColor: "rgba(36,18,63,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  backSpacer: { width: 36 },
  brandRow: { flexDirection: "row", alignItems: "flex-end", gap: 3 },
  brandWord: { fontFamily: fonts.serifSemibold, fontSize: 19, letterSpacing: -0.3, color: SKYLINE.paper },
  brandDot: { width: 5, height: 5, borderRadius: 1, backgroundColor: SKYLINE.marigold, marginBottom: 5 },
  // The card rises over the panel's bottom edge so it reads as one sheet laid
  // on the society, not a second page.
  card: {
    flex: 1,
    marginTop: -14,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    overflow: "hidden",
  },
});
