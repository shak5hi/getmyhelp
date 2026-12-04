import { StyleSheet } from "react-native";
import { Theme } from "../constants/themes";
import { fonts, spacing } from "../constants/tokens";

/**
 * Get-started screen.
 *
 * Fixed palette, not themed: the top half is the splash's last frame (the lit
 * society on purple-deep), so it must match the splash in light and dark mode.
 * Colours are the getmyhelp.in tokens.
 */
export const landing = {
  deep: "#24123F",
  paper: "#F7F4EE",
  ink: "#1B1525",
  inkSoft: "#4D4658",
  inkFaint: "#8B8494",
  line: "#E6E1D8",
  purple: "#5A2CA0",
  lilac: "#EEE8F7",
  lavender: "#C9B6F2",
  marigold: "#F2B33D",
  marigoldPressed: "#E5A62E",
  onMarigold: "#190C2E",
};

export const makeHomeStyles = (_t: Theme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: landing.paper },

    /* PANEL — the society */
    panel: {
      flex: 1,
      backgroundColor: landing.deep,
      paddingHorizontal: spacing.xxl,
      overflow: "hidden",
    },
    topBar: {
      marginTop: spacing.lg,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    brandRow: { flexDirection: "row", alignItems: "flex-end", gap: 3 },
    brandWord: {
      fontFamily: fonts.serifSemibold,
      fontSize: 22,
      letterSpacing: -0.4,
      color: landing.paper,
    },
    brandDot: { width: 6, height: 6, borderRadius: 1, backgroundColor: landing.marigold, marginBottom: 6 },
    langBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 32,
      paddingHorizontal: 11,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: "rgba(247,244,238,0.22)",
    },
    langBtnText: { fontFamily: fonts.semibold, fontSize: 12.5, color: landing.paper },

    /* CHAT — one message, one answer */
    chat: { marginTop: spacing.xxxl, gap: spacing.md },
    bubbleIn: {
      alignSelf: "flex-start",
      maxWidth: "80%",
      backgroundColor: landing.paper,
      borderRadius: 12,
      borderBottomLeftRadius: 3,
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    bubbleInText: { fontFamily: fonts.semibold, fontSize: 15, color: landing.ink, letterSpacing: -0.1 },
    bubbleTime: { fontFamily: fonts.medium, fontSize: 11, color: landing.inkFaint, marginTop: 3 },
    bubbleOut: {
      alignSelf: "flex-end",
      maxWidth: "84%",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: landing.marigold,
      borderRadius: 12,
      borderBottomRightRadius: 3,
      paddingVertical: 11,
      paddingHorizontal: 14,
    },
    bubbleOutText: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 14, color: landing.onMarigold, letterSpacing: -0.1 },

    skyline: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: -1,
      alignItems: "center",
      // The scale transform grows the skyline from its centre; nudge it down so
      // the towers stand on the panel's bottom edge.
      transform: [{ translateY: 22 }],
    },

    /* SHEET — the promise */
    sheet: {
      backgroundColor: landing.paper,
      paddingHorizontal: spacing.xxl,
      paddingTop: spacing.xxl + spacing.xs,
    },
    headlineLine: {
      fontFamily: fonts.light,
      fontSize: 32,
      lineHeight: 38,
      letterSpacing: -1.1,
      color: landing.ink,
    },
    headlineAccent: {
      fontFamily: fonts.serifSemibold,
      fontSize: 32,
      lineHeight: 38,
      letterSpacing: -0.6,
      color: landing.purple,
    },
    sub: {
      marginTop: spacing.md,
      fontFamily: fonts.medium,
      fontSize: 14,
      lineHeight: 20,
      color: landing.inkSoft,
    },
    cta: {
      marginTop: spacing.xxl,
      height: 56,
      borderRadius: 10,
      backgroundColor: landing.marigold,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingLeft: spacing.xl,
      paddingRight: 8,
    },
    ctaPressed: { backgroundColor: landing.marigoldPressed, transform: [{ scale: 0.985 }] },
    ctaText: { fontFamily: fonts.extrabold, fontSize: 16, letterSpacing: -0.2, color: landing.onMarigold },
    ctaArrow: {
      width: 40,
      height: 40,
      borderRadius: 8,
      backgroundColor: landing.deep,
      alignItems: "center",
      justifyContent: "center",
    },
    terms: {
      marginTop: spacing.lg,
      textAlign: "center",
      fontFamily: fonts.medium,
      fontSize: 12,
      color: landing.inkFaint,
    },
    termsLink: { fontFamily: fonts.semibold, color: landing.ink, textDecorationLine: "underline" },

    /* LANGUAGE MODAL */
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(27,21,37,0.45)",
      justifyContent: "center",
      paddingHorizontal: spacing.xxl,
    },
    modalCard: { backgroundColor: landing.paper, borderRadius: 14, padding: spacing.xl },
    modalTitle: { fontFamily: fonts.serifSemibold, fontSize: 22, color: landing.ink, letterSpacing: -0.3 },
    modalSub: { fontFamily: fonts.medium, fontSize: 13, color: landing.inkFaint, marginTop: 2, marginBottom: spacing.lg },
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
    modalOptionActive: { borderColor: landing.purple, backgroundColor: landing.lilac },
    modalOptionText: { fontFamily: fonts.semibold, fontSize: 15, color: landing.ink },
  });
