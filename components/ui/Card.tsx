import { useMemo } from "react";
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { radii, spacing } from "../../constants/tokens";
import { useTheme } from "../../src/ThemeContext";
import { Theme } from "../../constants/themes";

/**
 * The app's one card surface: page-contrasting fill, hairline border, 18px
 * radius, no drop shadow. The dashboard set this look. Every list item and
 * grouped panel should build on it, not redefine bg + radius + border.
 *
 * Pass `onPress` to make the whole card a target with the same press-scale
 * feel as GridCard and the buttons. `padded={false}` is for grouped lists that
 * draw their own rows and dividers edge to edge.
 */
export function Card({
  children,
  onPress,
  padded = true,
  style,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const { theme } = useTheme();
  const s = useMemo(() => makeStyles(theme), [theme]);
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const body = [s.card, padded && s.padded, style];

  if (!onPress) return <View style={body}>{children}</View>;

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        scale.value = withTiming(0.98, { duration: 110 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 15, stiffness: 260 });
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Animated.View style={[body, anim]}>{children}</Animated.View>
    </Pressable>
  );
}

export const makeCardStyle = (t: Theme): ViewStyle => ({
  backgroundColor: t.surface,
  borderRadius: radii.lg,
  borderWidth: 1,
  borderColor: t.border,
});

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: { ...makeCardStyle(t), overflow: "hidden" },
    padded: { padding: spacing.lg },
  });
