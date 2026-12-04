import { useMemo } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { Text } from "./Text";
import { spacing, type as typeScale } from "../../constants/tokens";
import { useTheme } from "../../src/ThemeContext";
import { Theme } from "../../constants/themes";

/**
 * Large-title header for tab root screens (Visitors, Society, Community,
 * Subscriptions, Profile). It sits on the page background with no bar and no
 * border, like iOS large titles. Before this, each tab hand-rolled its own
 * header in one of five sizes.
 *
 * `right` is for at most one or two compact controls (an icon button, a small
 * action). The screen's primary action belongs in the content, not here.
 */
export function ScreenHeader({
  title,
  subtitle,
  right,
  style,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { theme } = useTheme();
  const s = useMemo(() => makeStyles(theme), [theme]);
  return (
    <View style={[s.wrap, style]}>
      <View style={s.text}>
        <Text style={s.title} accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={s.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        )}
      </View>
      {right ? <View style={s.right}>{right}</View> : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: {
      flexDirection: "row",
      alignItems: "flex-end",
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.lg,
      paddingBottom: spacing.md,
      backgroundColor: t.bg,
    },
    text: { flex: 1 },
    title: { ...typeScale.largeTitle, color: t.text },
    subtitle: { ...typeScale.callout, color: t.textTertiary, marginTop: 4 },
    right: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginLeft: spacing.md },
  });
