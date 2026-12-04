import { useEffect } from "react";
import { Image, StyleSheet, View } from "react-native";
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

/**
 * Launch splash.
 *
 * Picks up exactly where the native splash leaves off: same paper colour, same
 * "gh" mark at the same size and position (the native splash draws
 * splash-icon.png at 180dp wide, and the mark fills 72% of that image). So the
 * hand-off is invisible, and then the mark lifts and the wordmark settles in
 * under it.
 *
 * About 1.6s from start to finish. It covers everything, and `onDone` fires
 * once it has faded out. Reduced-motion users get a plain short fade.
 */
const PAPER = "#F7F4EE";
const INK = "#1B1525";
const INK_MUTED = "#4D4658";
const MARIGOLD = "#F2B33D";

const MARK_W = 130; // 180dp native image × 0.72
const MARK_H = Math.round((MARK_W * 559) / 879);
const ease = Easing.bezier(0.16, 1, 0.3, 1); // the website's --ease-out

export default function BrandSplash({ onDone }: { onDone: () => void }) {
  const reduceMotion = useReducedMotion();

  const lift = useSharedValue(0); // 0 → 1: mark rises and shrinks
  const word = useSharedValue(0); // wordmark + rule
  const tag = useSharedValue(0); // tagline
  const out = useSharedValue(1); // whole overlay

  useEffect(() => {
    const finish = () => onDone();
    if (reduceMotion) {
      word.value = 1;
      tag.value = 1;
      lift.value = 1;
      out.value = withDelay(500, withTiming(0, { duration: 250 }, (ok) => ok && runOnJS(finish)()));
      return;
    }
    lift.value = withDelay(180, withTiming(1, { duration: 650, easing: ease }));
    word.value = withDelay(380, withTiming(1, { duration: 600, easing: ease }));
    tag.value = withDelay(620, withTiming(1, { duration: 500, easing: ease }));
    out.value = withDelay(
      1350,
      withTiming(0, { duration: 320, easing: Easing.out(Easing.quad) }, (ok) => ok && runOnJS(finish)())
    );
    // Shared values are stable refs, so this runs once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: out.value }));
  const markStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -38 * lift.value }, { scale: 1 - 0.28 * lift.value }],
  }));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.value,
    transform: [{ translateY: 10 * (1 - word.value) }],
  }));
  const ruleStyle = useAnimatedStyle(() => ({ width: 28 * word.value }));
  const tagStyle = useAnimatedStyle(() => ({
    opacity: tag.value,
    transform: [{ translateY: 6 * (1 - tag.value) }],
  }));

  return (
    <Animated.View style={[styles.container, overlayStyle]} pointerEvents="none">
      <View style={styles.center}>
        <Animated.View style={markStyle}>
          <Image
            source={require("../assets/images/logo-mark.png")}
            style={{ width: MARK_W, height: MARK_H }}
            resizeMode="contain"
          />
        </Animated.View>

        <Animated.View style={[styles.wordBlock, wordStyle]}>
          <Text style={styles.word}>GetMyHelp</Text>
          <Animated.View style={[styles.rule, ruleStyle]} />
        </Animated.View>

        <Animated.View style={tagStyle}>
          <Text style={styles.tagline}>Domestic help, organised by your society</Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: PAPER,
    zIndex: 9999,
    elevation: 9999,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  // Pulled up under the lifted mark so the group reads as one lock-up.
  wordBlock: { alignItems: "center", marginTop: -46 },
  word: {
    fontFamily: fonts.serifSemibold,
    fontSize: 32,
    letterSpacing: -0.6,
    color: INK,
  },
  rule: {
    height: 3,
    borderRadius: 2,
    backgroundColor: MARIGOLD,
    marginTop: 10,
  },
  tagline: {
    marginTop: 14,
    fontFamily: fonts.medium,
    fontSize: 13,
    letterSpacing: 0.1,
    color: INK_MUTED,
  },
});
