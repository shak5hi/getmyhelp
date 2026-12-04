/**
 * Theme palettes — "Paper & Ink".
 *
 * Lifted straight from getmyhelp.in so the app and the website read as one
 * brand: warm paper, plum-black ink, one purple accent, marigold as the single
 * warm highlight. Lilac, sage and peach are quiet tints for icon chips and
 * status surfaces — never large fills.
 *
 *   paper     #F7F4EE   page
 *   raised    #FDFCF9   cards
 *   ink       #1B1525   text
 *   purple    #5A2CA0   the accent
 *   marigold  #F2B33D   highlight (one per screen, at most)
 *   lilac     #EEE8F7   accent tint
 *   sage      #DFE6D1   success tint
 *   peach     #F7DFCD   warm tint
 *
 * Consumed via `useTheme()` (src/ThemeContext). Spacing / radii / fonts remain
 * in constants/tokens (theme-independent).
 */
export type Theme = {
  mode: "light" | "dark";
  bg: string;
  surface: string;
  card: string;
  /** Subtle filled control background — segmented tracks, icon chips, toggles. */
  surfaceAlt: string;
  border: string;
  /** Hairline divider inside cards/lists (can equal border). */
  divider: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentPressed: string;
  accentTint: string;
  /** Two-stop brand gradient: purple → deep purple. Used sparingly. */
  accentGradient: [string, string];
  /** Foreground that sits on top of the accent / gradient. */
  onAccent: string;
  /** Warm highlight (marigold) and the ink that sits on it. */
  highlight: string;
  highlightTint: string;
  onHighlight: string;
  /** Solid ink surface — dark tab bar, inverse chips, the menu button. */
  inverse: string;
  onInverse: string;
  /** Quiet decorative tints for icon chips (lilac / sage / peach / marigold). */
  tints: { lilac: string; sage: string; peach: string; marigold: string };
  success: string;
  successTint: string;
  warning: string;
  warningTint: string;
  danger: string;
  dangerTint: string;
  overlay: string;
  // soft elevation for the single hero card (whisper in light, none-needed in dark)
  heroShadow: object;
};

export const lightTheme: Theme = {
  mode: "light",
  bg: "#F7F4EE", // paper
  surface: "#FDFCF9", // paper-raised
  card: "#FDFCF9",
  surfaceAlt: "#EFEBE3", // pressed paper — tracks, skeletons
  border: "#E6E1D8", // ink at ~10% on paper, as a solid
  divider: "#EEEAE2",
  text: "#1B1525", // ink
  textSecondary: "#4D4658", // ink-muted
  textTertiary: "#8B8494",
  accent: "#5A2CA0", // purple
  accentPressed: "#4A2189",
  accentTint: "#EEE8F7", // lilac
  accentGradient: ["#5A2CA0", "#24123F"],
  onAccent: "#FFFFFF",
  highlight: "#F2B33D", // marigold
  highlightTint: "#FBE7BD",
  onHighlight: "#190C2E",
  inverse: "#1B1525",
  onInverse: "#F7F4EE",
  tints: { lilac: "#EEE8F7", sage: "#E4EAD8", peach: "#F7E3D4", marigold: "#FBEDCC" },
  success: "#3B5E45", // sage-ink
  successTint: "#DFE6D1",
  warning: "#8A5300", // marigold-ink
  warningTint: "#FBE7BD",
  danger: "#B4232F",
  dangerTint: "#F8E1DF",
  overlay: "rgba(27,21,37,0.40)",
  heroShadow: {
    shadowColor: "#1B1525",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
};

export const darkTheme: Theme = {
  mode: "dark",
  bg: "#140A24", // purple-night, a shade deeper
  surface: "#1E1233",
  card: "#1E1233",
  surfaceAlt: "#2A1C42",
  border: "#33254B",
  divider: "#281B3D",
  text: "#F7F4EE", // paper
  textSecondary: "#C7BED6",
  textTertiary: "#8C81A0",
  accent: "#C9B6F2", // lavender — purple itself is too dark to read on night
  accentPressed: "#B39CE8",
  accentTint: "#2E1F4A",
  accentGradient: ["#5A2CA0", "#24123F"],
  onAccent: "#190C2E",
  highlight: "#F2B33D",
  highlightTint: "#3A2A10",
  onHighlight: "#190C2E",
  inverse: "#F7F4EE",
  onInverse: "#1B1525",
  tints: { lilac: "#2E1F4A", sage: "#1F2C24", peach: "#33221C", marigold: "#33270F" },
  success: "#A9C8A0",
  successTint: "#1F2C24",
  warning: "#F2B33D",
  warningTint: "#33270F",
  danger: "#F08A8A",
  dangerTint: "#3A1A22",
  overlay: "rgba(0,0,0,0.6)",
  heroShadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 4,
  },
};
