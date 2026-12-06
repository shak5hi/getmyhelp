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
  // Dusk, not midnight: a near-neutral charcoal with only a breath of plum,
  // so long sessions don't feel like staring into saturated violet.
  bg: "#17151C",
  surface: "#201D27",
  card: "#201D27",
  surfaceAlt: "#2A2632",
  border: "#322D3B",
  divider: "#29252F",
  text: "#ECE8E1", // paper, dimmed — full paper glares on charcoal
  textSecondary: "#B7B0C0",
  textTertiary: "#827B8C",
  accent: "#B9A6E0", // muted lavender — purple itself is too dark to read on night
  accentPressed: "#A693D3",
  accentTint: "#2C2639",
  accentGradient: ["#4B3380", "#2A1F45"],
  onAccent: "#17151C",
  highlight: "#E0A84A", // marigold, a touch quieter at night
  highlightTint: "#3A2E18",
  onHighlight: "#190C2E",
  inverse: "#ECE8E1",
  onInverse: "#1B1525",
  tints: { lilac: "#2C2639", sage: "#222A24", peach: "#2F2420", marigold: "#2F2817" },
  success: "#9DBB95",
  successTint: "#222A24",
  warning: "#E0A84A",
  warningTint: "#2F2817",
  danger: "#E58B8B",
  dangerTint: "#36201F",
  overlay: "rgba(0,0,0,0.55)",
  heroShadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 2,
  },
};
