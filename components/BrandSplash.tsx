import { useEffect } from "react";
import { Image, StyleSheet, View } from "react-native";
import { setStatusBarStyle } from "expo-status-bar";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { Text } from "./ui/Text";
import { fonts } from "../constants/tokens";
import { useTheme } from "../src/ThemeContext";
import SocietySkyline, { SKYLINE } from "./brand/SocietySkyline";

/**
 * Launch splash — "every flat lights up".
 *
 * Frame 0 is the native splash exactly: the paper "gh" mark on purple-deep, at
 * the size the native splash draws it (180dp image, mark fills 72%). The mark
 * then steps aside, a small society rises in its place and its flats light up
 * in a wave, and the wordmark settles underneath. Then it fades out.
 *
 * About 2.2s. `onDone` fires after the fade. Reduced motion gets the lit
 * skyline with a short fade, and no wave.
 */
const MARK_W = 130; // 180dp × 0.72
const MARK_H = Math.round((MARK_W * 559) / 879);
const ease = Easing.bezier(0.16, 1, 0.3, 1); // the website's --ease-out

export default function BrandSplash({ onDone }: { onDone: () => void }) {
  const reduceMotion = useReducedMotion();
  const { theme } = useTheme();

  const mark = useSharedValue(1); // native-splash mark, fading away
  const city = useSharedValue(0); // skyline rising in
  const word = useSharedValue(0); // wordmark + tagline
  const out = useSharedValue(1); // whole overlay

  useEffect(() => {
    setStatusBarStyle("light");
    const finish = () => {
      // Hand the status bar back to the theme before the app shows through.
      setStatusBarStyle(theme.mode === "dark" ? "light" : "dark");
      onDone();
    };
    const fadeOut = (at: number) =>
      withDelay(at, withTiming(0, { duration: 300, easing: Easing.out(Easing.quad) }, (ok) => {
        if (ok) runOnJS(finish)();
      }));

    if (reduceMotion) {
      mark.value = 0;
      city.value = 1;
      word.value = 1;
      out.value = fadeOut(700);
      return;
    }
    mark.value = withDelay(120, withTiming(0, { duration: 320, easing: ease }));
    city.value = withDelay(260, withTiming(1, { duration: 600, easing: ease }));
    word.value = withDelay(1300, withTiming(1, { duration: 500, easing: ease }));
    out.value = fadeOut(1950);
    // Mount-only sequence.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: out.value }));
  const markStyle = useAnimatedStyle(() => ({
    opacity: mark.value,
    transform: [{ scale: 0.86 + 0.14 * mark.value }],
  }));
  const cityStyle = useAnimatedStyle(() => ({
    opacity: city.value,
    transform: [{ translateY: 24 * (1 - city.value) }],
  }));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.value,
    transform: [{ translateY: 8 * (1 - word.value) }],
  }));

  return (
    <Animated.View style={[styles.container, overlayStyle]} pointerEvents="none">
      {/* The native splash, continued. */}
      <Animated.View style={[styles.layer, markStyle]}>
        <Image
          source={require("../assets/images/logo-mark-paper.png")}
          style={{ width: MARK_W, height: MARK_H }}
          resizeMode="contain"
        />
      </Animated.View>

      {/* The society. */}
      <View style={styles.layer}>
        <Animated.View style={[styles.center, cityStyle]}>
          <SocietySkyline animate={!reduceMotion} delay={480} />
          <View style={styles.ground} />
        </Animated.View>

        <Animated.View style={[styles.center, wordStyle]}>
          <Text style={styles.word}>GetMyHelp</Text>
          <Text style={styles.tagline}>Domestic help, organised by your society</Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: SKYLINE.bg,
    zIndex: 9999,
    elevation: 9999,
  },
  layer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  center: { alignItems: "center" },
  ground: {
    width: 290,
    height: 1,
    backgroundColor: "rgba(247,244,238,0.18)",
  },
  word: {
    marginTop: 28,
    fontFamily: fonts.serifSemibold,
    fontSize: 34,
    letterSpacing: -0.6,
    color: SKYLINE.paper,
  },
  tagline: {
    marginTop: 6,
    fontFamily: fonts.medium,
    fontSize: 13,
    letterSpacing: 0.1,
    color: SKYLINE.lavender,
  },
});
