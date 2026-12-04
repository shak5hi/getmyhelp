import { TextStyle } from "react-native";

/**
 * Typeface families (loaded in app/_layout) — the getmyhelp.in pairing.
 *   Hanken Grotesk — UI, body and display: a warm, slightly humanist grotesque.
 *   Newsreader     — editorial serif for brand moments (splash, landing, hero).
 *
 * The display* keys are kept (most screens reference them) and now resolve to
 * Hanken too, so the whole app shares one sans.
 */
export const fonts = {
  light: "HankenGrotesk_300Light",
  regular: "HankenGrotesk_400Regular",
  medium: "HankenGrotesk_500Medium",
  semibold: "HankenGrotesk_600SemiBold",
  bold: "HankenGrotesk_700Bold",
  extrabold: "HankenGrotesk_800ExtraBold",
  serif: "Newsreader-Regular",
  serifSemibold: "Newsreader-SemiBold",
  serifBold: "Newsreader-Bold",
  displayLight: "HankenGrotesk_300Light",
  displayMedium: "HankenGrotesk_500Medium",
  displaySemibold: "HankenGrotesk_600SemiBold",
  displayBold: "HankenGrotesk_700Bold",
  displayExtrabold: "HankenGrotesk_800ExtraBold",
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

/** Corner radius scale — deliberately tight. Crisp corners read as considered;
 *  big soft radii read as generic. Cards top out at 12, sheets at 16. */
export const radii = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 14,
  xxl: 16,
  full: 999,
};

/** Elevation — ink-tinted and faint. Separation comes from borders and paper
 *  tone; shadows only hint at lift. */
export const shadows = {
  none: {},
  sm: {
    shadowColor: "#1B1525",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  md: {
    shadowColor: "#1B1525",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
    elevation: 3,
  },
  lg: {
    shadowColor: "#1B1525",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 6,
  },
  accent: {
    shadowColor: "#5A2CA0",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 4,
  },
};

/**
 * Type scale. One set of sizes for the whole app, in Hanken Grotesk.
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
  largeTitle: { fontFamily: fonts.displayBold, fontSize: 28, lineHeight: 34, letterSpacing: -0.9 },
  title: { fontFamily: fonts.displayBold, fontSize: 20, lineHeight: 26, letterSpacing: -0.4 },
  headline: { fontFamily: fonts.displayBold, fontSize: 16, lineHeight: 22, letterSpacing: -0.3 },
  body: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  callout: { fontFamily: fonts.displayMedium, fontSize: 13, lineHeight: 18, letterSpacing: -0.1 },
  caption: { fontFamily: fonts.displayMedium, fontSize: 12, lineHeight: 16 },
  overline: { fontFamily: fonts.displaySemibold, fontSize: 11, lineHeight: 14, letterSpacing: 1.1, textTransform: "uppercase" },
  button: { fontFamily: fonts.displayBold, fontSize: 15, letterSpacing: -0.2 },
};
