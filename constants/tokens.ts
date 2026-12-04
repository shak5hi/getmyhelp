import { TextStyle } from "react-native";

/**
 * Typeface families (loaded in app/_layout).
 *   Inter      — UI / body: minimal, neutral, legible at small sizes.
 *   Newsreader — editorial serif for big greetings & display moments.
 */
export const fonts = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  extrabold: "Inter_800ExtraBold",
  serif: "Newsreader-Regular",
  serifSemibold: "Newsreader-SemiBold",
  /** Display — geometric grotesque with rounder counters than Inter. Used for
   *  marketing/onboarding moments where Inter reads too utilitarian. */
  displayMedium: "PlusJakartaSans_500Medium",
  displaySemibold: "PlusJakartaSans_600SemiBold",
  displayBold: "PlusJakartaSans_700Bold",
  displayExtrabold: "PlusJakartaSans_800ExtraBold",
};

/** Layout breakpoints (px, shortest window dimension) — mobile is the
 *  implicit default below `tablet`. Used by src/useResponsive.ts to switch
 *  the floating tab bar for a persistent side nav on wider viewports. */
export const breakpoints = {
  tablet: 768,
  desktop: 1024,
};

/** 4 / 8 px spacing rhythm. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
};

/** Corner radius scale. */
export const radii = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  xxl: 28,
  full: 999,
};

/** Elevation — on dark, separation comes mostly from surface lift; shadows stay subtle. */
export const shadows = {
  none: {},
  sm: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 2,
  },
  md: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 18,
    elevation: 4,
  },
  lg: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.4,
    shadowRadius: 28,
    elevation: 8,
  },
  accent: {
    shadowColor: "#7C3AED",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 8,
  },
};

/**
 * Type scale. One set of sizes for the whole app, in Plus Jakarta Sans (the
 * display face the dashboard established), with Inter kept for long body copy.
 * Colour-free on purpose: pair with a theme colour at the call site, so every
 * style here works in light and dark.
 *
 *   largeTitle  screen titles (tab roots)
 *   title       card / sheet / dialog titles, profile name
 *   headline    section headers, list-row titles
 *   body        default reading text
 *   callout     secondary row text, subtitles
 *   caption     metadata, timestamps
 *   overline    small uppercase labels ("TODAY · MONDAY")
 */
export const type: Record<
  "largeTitle" | "title" | "headline" | "body" | "callout" | "caption" | "overline" | "button",
  TextStyle
> = {
  largeTitle: { fontFamily: fonts.displayExtrabold, fontSize: 28, lineHeight: 34, letterSpacing: -0.8 },
  title: { fontFamily: fonts.displayBold, fontSize: 20, lineHeight: 26, letterSpacing: -0.4 },
  headline: { fontFamily: fonts.displayBold, fontSize: 16, lineHeight: 22, letterSpacing: -0.3 },
  body: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  callout: { fontFamily: fonts.displayMedium, fontSize: 13, lineHeight: 18, letterSpacing: -0.1 },
  caption: { fontFamily: fonts.displayMedium, fontSize: 12, lineHeight: 16 },
  overline: { fontFamily: fonts.displaySemibold, fontSize: 11, lineHeight: 14, letterSpacing: 1.1, textTransform: "uppercase" },
  button: { fontFamily: fonts.displayBold, fontSize: 15, letterSpacing: -0.2 },
};
