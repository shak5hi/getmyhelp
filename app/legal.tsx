import { useMemo } from "react";
import { Linking, ScrollView, StyleSheet, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { Text } from "../components/ui/Text";
import { useTheme } from "../src/ThemeContext";
import { Theme } from "../constants/themes";
import { fonts, radii, spacing } from "../constants/tokens";
import legal from "../legal/content.json";
import { useT } from "../src/useT";

/**
 * Terms and Conditions (`/legal?doc=terms`) or Privacy Policy
 * (`/legal?doc=privacy`). The text lives in legal/content.json, which also
 * builds the public web pages the Play Store listing links to, so the app and
 * the website never disagree. Reachable signed out (from the welcome screen).
 */
export default function LegalScreen() {
  const { theme } = useTheme();
  const s = useMemo(() => makeStyles(theme), [theme]);
  const { doc } = useLocalSearchParams<{ doc?: string }>();
  const page = doc === "privacy" ? legal.privacy : legal.terms;
  const t = useT();

  return (
    <>
      {/* The page has its own big title; the bar keeps just the back button. */}
      <Stack.Screen options={{ headerTitle: "" }} />
      <ScrollView style={s.container} contentContainerStyle={s.content}>
        <Text style={s.title} accessibilityRole="header">
          {page.title}
        </Text>
        <Text style={s.meta}>
          {legal.app} · {legal.operator} · Last updated {legal.updated}
        </Text>
        {/* The legal text itself is English only; say so in Hindi. */}
        {t.lang !== "en" && <Text style={s.meta}>{t("common.legalEnglishOnly")}</Text>}
        <Text style={s.intro}>{page.intro}</Text>

        {page.sections.map((sec) => (
          <View key={sec.h} style={s.section}>
            <Text style={s.h} accessibilityRole="header">
              {sec.h}
            </Text>
            {sec.p.map((para, i) => (
              <Text key={i} style={s.p}>
                {withEmailLinks(para, s.link)}
              </Text>
            ))}
          </View>
        ))}

        <View style={s.contact}>
          <Text style={s.contactText}>
            Questions? Write to{" "}
            <Text style={s.link} onPress={() => Linking.openURL(`mailto:${legal.email}`).catch(() => {})}>
              {legal.email}
            </Text>
          </Text>
        </View>
      </ScrollView>
    </>
  );
}

/** Make the support address tappable wherever it appears in the text. */
function withEmailLinks(text: string, linkStyle: object) {
  const parts = text.split(legal.email);
  if (parts.length === 1) return text;
  return parts.flatMap((part, i) =>
    i === 0
      ? [part]
      : [
          <Text key={i} style={linkStyle} onPress={() => Linking.openURL(`mailto:${legal.email}`).catch(() => {})}>
            {legal.email}
          </Text>,
          part,
        ]
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    content: { padding: spacing.xl, paddingBottom: 48 },
    title: { fontFamily: fonts.displayBold, fontSize: 26, color: t.text, letterSpacing: -0.4 },
    meta: { fontFamily: fonts.medium, fontSize: 12.5, color: t.textTertiary, marginTop: 6 },
    intro: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 23, color: t.text, marginTop: spacing.lg },
    section: { marginTop: spacing.xl },
    h: { fontFamily: fonts.displayBold, fontSize: 16.5, color: t.text, marginBottom: 8 },
    p: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 22, color: t.textSecondary, marginBottom: 10 },
    link: { color: t.accent, fontFamily: fonts.semibold, textDecorationLine: "underline" },
    contact: {
      marginTop: spacing.xl,
      padding: spacing.lg,
      borderRadius: radii.lg,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
    },
    contactText: { fontFamily: fonts.medium, fontSize: 14, color: t.text },
  });
