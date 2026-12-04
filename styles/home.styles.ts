import { StyleSheet } from "react-native";
import { Theme } from "../constants/themes";
import { fonts, spacing } from "../constants/tokens";

/**
 * Get-started screen.
 *
 * Fixed palette, not themed: this is the frame right after the splash, so it
 * stays on the same paper in light and dark mode or the hand-off flickers.
 * Colours are the getmyhelp.in tokens.
 */
export const landing = {
  paper: "#F7F4EE",
  raised: "#FDFCF9",
  ink: "#1B1525",
  inkSoft: "#4D4658",
  inkFaint: "#8B8494",
  line: "#E6E1D8",
  purple: "#5A2CA0",
  lilac: "#EEE8F7",
  sage: "#DFE6D1",
  sageInk: "#3B5E45",
  marigold: "#F2B33D",
  marigoldPressed: "#E5A62E",
  onMarigold: "#190C2E",
};

export const makeHomeStyles = (_t: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: landing.paper,
    },
    content: {
      flex: 1,
      paddingHorizontal: spacing.xxl,
    },

    /* TOP BAR */
    topBar: {
      marginTop: spacing.huge + spacing.lg,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    brandLogo: { width: 34, height: 22 },
    brandWord: {
      fontFamily: fonts.serifSemibold,
      fontSize: 19,
      letterSpacing: -0.3,
      color: landing.ink,
    },
    langBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 34,
      paddingHorizontal: 12,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: landing.line,
      backgroundColor: landing.raised,
    },
    langBtnText: {
      fontFamily: fonts.semibold,
      fontSize: 12.5,
      color: landing.ink,
    },

    /* LANGUAGE MODAL */
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(27,21,37,0.40)",
      justifyContent: "center",
      paddingHorizontal: spacing.xxl,
    },
    modalCard: {
      backgroundColor: landing.raised,
      borderRadius: 14,
      padding: spacing.xl,
    },
    modalTitle: {
      fontFamily: fonts.serifSemibold,
      fontSize: 22,
      color: landing.ink,
      letterSpacing: -0.3,
    },
    modalSub: {
      fontFamily: fonts.medium,
      fontSize: 13,
      color: landing.inkFaint,
      marginTop: 2,
      marginBottom: spacing.lg,
    },
    modalOption: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      height: 52,
      paddingHorizontal: spacing.lg,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: landing.line,
      marginTop: spacing.sm,
    },
    modalOptionActive: {
      borderColor: landing.purple,
      backgroundColor: landing.lilac,
    },
    modalOptionText: {
      fontFamily: fonts.semibold,
      fontSize: 15,
      color: landing.ink,
    },

    /* HEADLINE */
    headline: { marginTop: spacing.huge + spacing.sm },
    eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: spacing.lg },
    eyebrowDot: { width: 6, height: 6, borderRadius: 1.5, backgroundColor: landing.marigold },
    eyebrow: {
      fontFamily: fonts.semibold,
      fontSize: 11.5,
      letterSpacing: 1.1,
      textTransform: "uppercase",
      color: landing.inkSoft,
    },
    headlineLine: {
      fontFamily: fonts.light,
      fontSize: 40,
      lineHeight: 46,
      letterSpacing: -1.4,
      color: landing.ink,
    },
    headlineAccent: {
      fontFamily: fonts.serifSemibold,
      fontSize: 46,
      lineHeight: 52,
      letterSpacing: -1,
      color: landing.purple,
    },

    /* STAGE — two cards, the second nudged right so they read as a stack. */
    stage: { marginTop: spacing.xxxl, gap: spacing.md },
    card: {
      backgroundColor: landing.raised,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: landing.line,
      padding: spacing.lg,
      shadowColor: landing.ink,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.05,
      shadowRadius: 14,
      elevation: 1,
    },
    cardOffset: { marginLeft: spacing.huge, marginRight: -spacing.sm },
    cardRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
    avatar: {
      width: 38,
      height: 38,
      borderRadius: 10,
      backgroundColor: landing.lilac,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: { fontFamily: fonts.bold, fontSize: 15, color: landing.purple },
    cardName: { fontFamily: fonts.bold, fontSize: 15, color: landing.ink, letterSpacing: -0.2 },
    cardMeta: { fontFamily: fonts.medium, fontSize: 12.5, color: landing.inkFaint, marginTop: 1 },
    presentChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: landing.sage,
    },
    presentDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: landing.sageInk },
    presentText: { fontFamily: fonts.bold, fontSize: 11, color: landing.sageInk },
    cardDivider: { height: 1, backgroundColor: landing.line, marginVertical: spacing.md },
    cardFoot: { flexDirection: "row", alignItems: "center", gap: 6 },
    cardFootText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: landing.inkSoft },
    cardFootRight: { fontFamily: fonts.semibold, fontSize: 12, color: landing.inkFaint },

    statLabel: { fontFamily: fonts.medium, fontSize: 12.5, color: landing.inkSoft },
    statRow: { flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 4 },
    statValue: {
      fontFamily: fonts.semibold,
      fontSize: 40,
      lineHeight: 46,
      letterSpacing: -1.5,
      color: landing.ink,
    },
    statOf: { fontFamily: fonts.medium, fontSize: 14, color: landing.inkFaint },
    segments: { flexDirection: "row", gap: 4, marginTop: spacing.md },
    segment: { flex: 1, height: 22, borderRadius: 4 },
    segmentOn: { backgroundColor: landing.purple },
    segmentOff: { borderWidth: 1, borderStyle: "dashed", borderColor: "#CFC7DC" },

    /* FOOTER */
    footer: {
      marginTop: "auto",
      paddingBottom: spacing.huge,
    },
    tagline: {
      fontFamily: fonts.medium,
      fontSize: 14,
      lineHeight: 21,
      color: landing.inkSoft,
      marginBottom: spacing.xl,
    },
    cta: {
      height: 54,
      borderRadius: 10,
      backgroundColor: landing.marigold,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    ctaPressed: { backgroundColor: landing.marigoldPressed, transform: [{ scale: 0.985 }] },
    ctaText: {
      fontFamily: fonts.extrabold,
      fontSize: 16,
      letterSpacing: -0.2,
      color: landing.onMarigold,
    },
    terms: {
      marginTop: spacing.lg,
      textAlign: "center",
      fontFamily: fonts.medium,
      fontSize: 12,
      color: landing.inkFaint,
    },
    termsLink: {
      fontFamily: fonts.semibold,
      color: landing.ink,
      textDecorationLine: "underline",
    },
  });
