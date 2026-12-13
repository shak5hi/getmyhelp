import React, { useMemo } from "react";
import { View, StyleSheet } from "react-native";
import PrimaryButton from "../PrimaryButton";
import { Text } from "./Text";
import { Ionicons } from "@expo/vector-icons";
import { fonts, radii, spacing, type as typeScale } from "../../constants/tokens";
import { useTheme } from "../../src/ThemeContext";
import { Theme } from "../../constants/themes";
import { useT } from "../../src/useT";

/**
 * Shown when a fetch fails — replaces the old pattern where errors were logged to
 * the console and the screen rendered an identical "empty" state with no recourse.
 * Always offers a retry.
 */
interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryText?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title,
  message,
  onRetry,
  retryText,
}) => {
  const { theme } = useTheme();
  const t = useT();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Ionicons name="cloud-offline-outline" size={30} color={theme.textTertiary} />
      </View>
      <Text style={styles.title}>{title ?? t("common.errorTitle")}</Text>
      <Text style={styles.message}>{message ?? t("common.errorText")}</Text>
      {onRetry && (
        <PrimaryButton title={retryText ?? t("common.tryAgain")} icon="refresh" onPress={onRetry} size="md" variant="secondary" style={styles.button} />
      )}
    </View>
  );
};

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    container: { alignItems: "center", justifyContent: "center", paddingVertical: 64, paddingHorizontal: 32 },
    iconWrap: {
      width: 64,
      height: 64,
      borderRadius: radii.xl,
      backgroundColor: t.surfaceAlt,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: spacing.lg,
    },
    title: { ...typeScale.headline, fontSize: 17, color: t.text, textAlign: "center" },
    message: {
      fontFamily: fonts.regular,
      fontSize: 13.5,
      lineHeight: 20,
      color: t.textSecondary,
      textAlign: "center",
      marginTop: 6,
    },
    button: { marginTop: spacing.xl },
  });
