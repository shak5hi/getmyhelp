import React, { useMemo } from "react";
import { View, StyleSheet } from "react-native";
import PrimaryButton from "../PrimaryButton";
import { Text } from "./Text";
import { Ionicons } from "@expo/vector-icons";
import { fonts, radii, spacing, type as typeScale } from "../../constants/tokens";
import { useTheme } from "../../src/ThemeContext";
import { Theme } from "../../constants/themes";

interface EmptyStateProps {
  title: string;
  message: string;
  icon?: keyof typeof Ionicons.glyphMap;
  actionText?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  message,
  icon = "document-text-outline",
  actionText,
  onAction,
}) => {
  const { theme } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={30} color={theme.textTertiary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {actionText && onAction && (
        <PrimaryButton title={actionText} onPress={onAction} size="md" style={styles.button} />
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
