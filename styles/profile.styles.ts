import { StyleSheet } from "react-native";
import { radii, spacing, fonts, type as typeScale } from "../constants/tokens";
import { Theme } from "../constants/themes";

export const makeStyles = (t: Theme) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: t.bg,
  },
  safeArea: {
    flex: 1,
    backgroundColor: t.bg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: t.bg,
  },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: 120,
  },

  /* ===== IDENTITY CARD ===== */
  profileCard: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.xs,
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  profileInfo: {
    flex: 1,
    marginLeft: 14,
  },
  // Same treatment as the dashboard avatar, so the user's mark looks the same everywhere.
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: t.accentTint,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  avatarText: {
    fontFamily: fonts.displayExtrabold,
    fontSize: 22,
    color: t.accent,
  },
  userName: { ...typeScale.title, color: t.text },
  userPhone: {
    ...typeScale.callout,
    color: t.textSecondary,
    marginTop: 2,
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: t.divider,
  },
  userAddress: {
    ...typeScale.callout,
    color: t.textSecondary,
    flexShrink: 1,
  },

  /* ===== SECTION CARDS ===== */
  sectionContainer: {
    marginBottom: spacing.xxl,
  },
  sectionTitle: {
    ...typeScale.overline,
    color: t.textTertiary,
    marginBottom: 10,
    marginLeft: 4,
  },
  card: {
    backgroundColor: t.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: t.border,
    overflow: "hidden",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 60,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  menuItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: t.surfaceAlt,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  iconContainerDanger: {
    backgroundColor: t.dangerTint,
  },
  menuItemTitle: {
    fontFamily: fonts.displaySemibold,
    fontSize: 15,
    letterSpacing: -0.2,
    color: t.text,
  },
  menuItemTitleDanger: {
    color: t.danger,
  },
  // Inset to line up with the row titles, past the icon chip.
  divider: {
    height: 1,
    backgroundColor: t.divider,
    marginLeft: 66,
  },

  /* ===== PREFERENCE ROWS (toggle / value / language) ===== */
  prefValue: {
    fontFamily: fonts.displaySemibold,
    fontSize: 14,
    color: t.textSecondary,
  },
  langPills: {
    flexDirection: "row",
    gap: 6,
  },
  langPill: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: t.surfaceAlt,
  },
  langPillActive: {
    backgroundColor: t.accent,
  },
  langPillText: {
    fontFamily: fonts.displaySemibold,
    fontSize: 13,
    color: t.textSecondary,
  },
  langPillTextActive: {
    color: t.onAccent,
  },

  /* ===== DELETE DIALOG ===== */
  dialogInput: {
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: t.text,
    backgroundColor: t.bg,
    marginBottom: spacing.lg,
  },

  bottomPadding: {
    height: 40,
  },
});
