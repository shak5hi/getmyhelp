import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

/**
 * Three residential towers whose flats light up one by one — the website's hero
 * idea ("every flat in the society lights up") in a few dozen rectangles.
 *
 * Shared by the launch splash (windows light in a wave) and the landing screen
 * (already lit), so the hand-off between them is the same picture.
 *
 *   animate  light the windows in a wave on mount (else render lit)
 *   delay    ms before the wave starts
 *   scale    uniform size multiplier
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
  scale = 1,
}: {
  animate?: boolean;
  delay?: number;
  scale?: number;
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
                    return (
                      <Window
                        key={c}
                        color={litColor(seed)}
                        animate={animate}
                        delay={delay + wave}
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
}: {
  color: string;
  animate: boolean;
  delay: number;
}) {
  const on = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (animate) on.value = withDelay(delay, withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }));
    // Mount-only: the wave plays once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], [SKYLINE.dim, color]),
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
