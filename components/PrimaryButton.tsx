import { useMemo } from "react";
import { Pressable, StyleSheet, ActivityIndicator, View, StyleProp, ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { Text } from "./ui/Text";
import { Ionicons } from "@expo/vector-icons";
import { type as typeScale } from "../constants/tokens";
import { useTheme } from "../src/ThemeContext";
import { Theme } from "../constants/themes";

/**
 * The app's one button. Every call to action uses this rather than a
 * hand-rolled TouchableOpacity, so height, radius, type and press feel match
 * on every screen.
 *
 *   primary    filled accent: the one main action on a screen
 *   secondary  accent tint: a supporting action next to a primary
 *   ghost      outlined: cancel, or a quiet alternative
 *   danger     filled danger: destructive confirmations only
 *
 * Sizes: "lg" (52) for full-width screen actions, "md" (44) for dialogs,
 * empty states and inline actions. Both meet the 44pt minimum touch target.
 */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export default function PrimaryButton({
  title,
  onPress,
  variant = "primary",
  size = "lg",
  icon,
  loading = false,
  disabled = false,
  style,
  contentStyle,
  accessibilityLabel,
}: {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: "lg" | "md";
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  /** Outer layout (margins, alignSelf, flex). */
  style?: StyleProp<ViewStyle>;
  /** The button surface itself. Only for fixed-palette screens like the landing page. */
  contentStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const filled = variant === "primary" || variant === "danger";
  const tint = filled ? theme.onAccent : variant === "secondary" ? theme.accent : theme.text;
  const inactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      onPressIn={() => {
        scale.value = withTiming(0.97, { duration: 100 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 15, stiffness: 280 });
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={style}
    >
      <Animated.View
        style={[
          styles.button,
          size === "md" && styles.md,
          variant === "primary" && styles.primary,
          variant === "secondary" && styles.secondary,
          variant === "ghost" && styles.ghost,
          variant === "danger" && styles.danger,
          inactive && styles.disabled,
          contentStyle,
          anim,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={tint} />
        ) : (
          <View style={styles.row}>
            {icon && <Ionicons name={icon} size={size === "md" ? 16 : 18} color={tint} />}
            <Text style={[styles.text, size === "md" && styles.textMd, { color: tint }]} numberOfLines={1}>
              {title}
            </Text>
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    button: {
      height: 52,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 22,
    },
    md: { height: 44, borderRadius: 8, paddingHorizontal: 18 },
    row: { flexDirection: "row", alignItems: "center", gap: 8 },
    primary: {
      backgroundColor: t.accent,
      // Flat. A coloured glow under a button is the quickest way to look templated.
    },
    secondary: { backgroundColor: t.accentTint },
    ghost: { backgroundColor: "transparent", borderWidth: 1, borderColor: t.border },
    danger: { backgroundColor: t.danger },
    disabled: { opacity: 0.5 },
    text: { ...typeScale.button },
    textMd: { fontSize: 14 },
  });
