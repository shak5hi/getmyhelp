import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

/**
 * Three residential towers whose flats light up one by one — the website's hero
 * idea ("every flat in the society lights up") in a few dozen rectangles.
 *
 * Shared by the launch splash (windows light in a wave) and the landing screen
 * (already lit), so the hand-off between them is the same picture.
 *
 *   animate    light the windows in a wave on mount (else render lit)
 *   delay      ms before the wave starts
 *   speed      wave speed multiplier (2 = twice as fast)
 *   scale      uniform size multiplier
 *   muted      windows glow softly — a background hint rather than a picture
 *   highlight  index of one window that pulses marigold ("your flat")
 */
export const SKYLINE = {
  bg: "#24123F", // purple-deep
  towerA: "#321B58",
  towerB: "#3C2169",
  dim: "rgba(247,244,238,0.07)",
  marigold: "#F2B33D",
  paper: "#F7F4EE",
  lavender: "#C9B6F2",
};

const W = 12; // window
const H = 16;
const GAP = 7;
const PAD = 9;

type TowerSpec = { cols: number; rows: number; color: string; tank?: boolean };
const TOWERS: TowerSpec[] = [
  { cols: 3, rows: 6, color: SKYLINE.towerA },
  { cols: 4, rows: 9, color: SKYLINE.towerB, tank: true },
  { cols: 3, rows: 5, color: SKYLINE.towerA },
];

// Deterministic pseudo-random per window, so the pattern is stable between
// renders and between the splash and the landing screen.
const rand = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};
const litColor = (seed: number) => {
  const r = rand(seed);
  return r < 0.68 ? SKYLINE.marigold : r < 0.9 ? SKYLINE.paper : SKYLINE.lavender;
};

function SocietySkyline({
  animate = false,
  delay = 0,
  speed = 1,
  scale = 1,
  muted = false,
  highlight,
}: {
  animate?: boolean;
  delay?: number;
  speed?: number;
  scale?: number;
  muted?: boolean;
  highlight?: number;
}) {
  let seed = 0;
  return (
    <View style={[styles.row, { transform: [{ scale }] }]}>
      {TOWERS.map((t, ti) => {
        const width = PAD * 2 + t.cols * W + (t.cols - 1) * GAP;
        const height = PAD * 2 + t.rows * H + (t.rows - 1) * GAP;
        return (
          <View key={ti} style={{ alignItems: "center" }}>
            {t.tank && <View style={[styles.tank, { backgroundColor: t.color }]} />}
            <View style={[styles.tower, { width, height, backgroundColor: t.color }]}>
              {Array.from({ length: t.rows }).map((_, r) => (
                <View key={r} style={styles.floor}>
                  {Array.from({ length: t.cols }).map((__, c) => {
                    seed += 1;
                    // Wave rises from the ground floor of the left tower up and
                    // across, with a little jitter so it feels lived-in.
                    const fromGround = t.rows - 1 - r;
                    const wave = (ti * 3 + c) * 38 + fromGround * 52 + rand(seed + 99) * 140;
                    const isHome = highlight === seed;
                    return (
                      <Window
                        key={c}
                        color={isHome ? SKYLINE.marigold : litColor(seed)}
                        animate={animate}
                        delay={delay + wave / speed}
                        duration={260 / Math.max(1, speed * 0.75)}
                        muted={muted && !isHome}
                        pulse={isHome}
                      />
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const Window = memo(function Window({
  color,
  animate,
  delay,
  duration,
  muted,
  pulse,
}: {
  color: string;
  animate: boolean;
  delay: number;
  duration: number;
  muted: boolean;
  pulse: boolean;
}) {
  const on = useSharedValue(animate ? 0 : 1);
  const glow = useSharedValue(1);
  useEffect(() => {
    if (animate) on.value = withDelay(delay, withTiming(1, { duration, easing: Easing.out(Easing.quad) }));
    if (pulse) {
      glow.value = withRepeat(
        withSequence(withTiming(0.45, { duration: 900 }), withTiming(1, { duration: 900 })),
        -1
      );
    }
    // Mount-only: the wave plays once, the pulse loops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], [SKYLINE.dim, color]),
    opacity: muted ? 0.28 : glow.value,
  }));
  return <Animated.View style={[styles.window, style]} />;
});

export default memo(SocietySkyline);

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  tower: {
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    padding: PAD,
    gap: GAP,
  },
  tank: { width: 22, height: 10, borderTopLeftRadius: 2, borderTopRightRadius: 2, marginBottom: 2 },
  floor: { flexDirection: "row", gap: GAP },
  window: { width: W, height: H, borderRadius: 2 },
});
