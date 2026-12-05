import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "../components/ui/Text";
import { getMyResidence } from "../src/api/societyApi";
import { useFeature } from "../src/FeatureContext";
import { MODULES } from "../src/featureRegistry";
import { useTheme } from "../src/ThemeContext";
import { Theme } from "../constants/themes";
import { fonts, radii, spacing } from "../constants/tokens";

/**
 * Help & Support. Tickets are held back this release, so this says who to
 * talk to (the society's management, who run GetMyHelp for the society) and
 * what to have ready, and links to the things the app can already do.
 */
export default function HelpScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const s = useMemo(() => makeStyles(theme), [theme]);
  const chatbotEnabled = useFeature(MODULES.chatbot);
  const [residence, setResidence] = useState<{ society?: string; home?: string }>({});

  useEffect(() => {
    getMyResidence()
      .then((r) =>
        setResidence({
          society: r.societyName || undefined,
          home: [r.towerName, r.flatNumber ? `Flat ${r.flatNumber}` : null].filter(Boolean).join(", ") || undefined,
        })
      )
      .catch(() => {});
  }, []);

  const office = residence.society ? `the ${residence.society} society office` : "your society office";

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      <Text style={s.lead}>
        GetMyHelp is run by your society&apos;s management. For anything you need, from your help&apos;s
        timings to a bill, get in touch with them directly.
      </Text>

      <Section s={s} theme={theme} icon="business-outline" title="Contact your society">
        <Bullet s={s}>
          <Text style={s.strong}>Visit {office}</Text> during office hours and speak to the society admin or
          manager.
        </Bullet>
        <Bullet s={s}>
          <Text style={s.strong}>Call or message the society office</Text> on the number on your society notice
          board, or ask in your residents&apos; group.
        </Bullet>
        <Bullet s={s}>
          <Text style={s.strong}>Urgent at the gate?</Text> The security desk can reach the society admin for
          you.
        </Bullet>
      </Section>

      <Section s={s} theme={theme} icon="chatbubble-ellipses-outline" title="What they can help with">
        <Bullet s={s}>Your help: timings, missed days, or a replacement</Bullet>
        <Bullet s={s}>Plans and payments: invoices, plan changes, refunds</Bullet>
        <Bullet s={s}>Your account: flat, tower or phone number changes</Bullet>
      </Section>

      <Section s={s} theme={theme} icon="clipboard-outline" title="Have these ready">
        <Bullet s={s}>
          Your flat and tower{residence.home ? <Text style={s.strong}> ({residence.home})</Text> : null}
        </Bullet>
        <Bullet s={s}>The phone number you use to sign in</Bullet>
        <Bullet s={s}>The invoice number, for a billing question (it&apos;s in Invoices)</Bullet>
      </Section>

      <Text style={s.overline}>DO IT IN THE APP</Text>
      <View style={s.links}>
        <LinkRow
          s={s}
          theme={theme}
          icon="calendar-outline"
          title="Report a missed day"
          hint="Subscriptions → Report absence"
          onPress={() => router.push("/(tabs)/subscriptions")}
        />
        <LinkRow
          s={s}
          theme={theme}
          icon="receipt-outline"
          title="Invoices and receipts"
          hint="See, pay or download your bills"
          onPress={() => router.push("/invoices")}
          isLast={!chatbotEnabled}
        />
        {chatbotEnabled && (
          <LinkRow
            s={s}
            theme={theme}
            icon="sparkles-outline"
            title="Ask AI"
            hint="Quick answers about your help and plan"
            onPress={() => router.push("/(tabs)/chatbot")}
            isLast
          />
        )}
      </View>
    </ScrollView>
  );
}

type S = ReturnType<typeof makeStyles>;

function Section({
  s,
  theme,
  icon,
  title,
  children,
}: {
  s: S;
  theme: Theme;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={s.card}>
      <View style={s.cardHeader}>
        <View style={s.iconChip}>
          <Ionicons name={icon} size={18} color={theme.accent} />
        </View>
        <Text style={s.cardTitle} accessibilityRole="header">{title}</Text>
      </View>
      <View style={{ gap: 10 }}>{children}</View>
    </View>
  );
}

function Bullet({ s, children }: { s: S; children: React.ReactNode }) {
  return (
    <View style={s.bullet}>
      <View style={s.dot} />
      <Text style={s.body}>{children}</Text>
    </View>
  );
}

function LinkRow({
  s,
  theme,
  icon,
  title,
  hint,
  onPress,
  isLast,
}: {
  s: S;
  theme: Theme;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  hint: string;
  onPress: () => void;
  isLast?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [s.linkRow, !isLast && s.linkDivider, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name={icon} size={20} color={theme.text} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.linkTitle}>{title}</Text>
        <Text style={s.linkHint}>{hint}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.textTertiary} />
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    content: { padding: spacing.xl, paddingBottom: 48, gap: spacing.lg },
    lead: { fontFamily: fonts.medium, fontSize: 15.5, color: t.textSecondary, lineHeight: 22 },
    card: {
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: radii.lg,
      padding: spacing.lg,
      gap: 14,
    },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
    iconChip: {
      width: 34,
      height: 34,
      borderRadius: radii.md,
      backgroundColor: t.accentTint,
      alignItems: "center",
      justifyContent: "center",
    },
    cardTitle: { fontFamily: fonts.bold, fontSize: 16, color: t.text, letterSpacing: -0.2 },
    bullet: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
    dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: t.textTertiary, marginTop: 8 },
    body: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: t.textSecondary, lineHeight: 20 },
    strong: { fontFamily: fonts.semibold, color: t.text },
    overline: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, color: t.textTertiary, marginTop: spacing.sm },
    links: {
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: radii.lg,
      paddingHorizontal: spacing.lg,
    },
    linkRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14 },
    linkDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.divider },
    linkTitle: { fontFamily: fonts.semibold, fontSize: 15, color: t.text },
    linkHint: { fontFamily: fonts.medium, fontSize: 12.5, color: t.textTertiary },
  });
