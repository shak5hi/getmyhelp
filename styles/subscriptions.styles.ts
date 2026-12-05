import { StyleSheet } from "react-native";
import { radii, spacing, fonts, type as typeScale } from "../constants/tokens";
import { Theme } from "../constants/themes";

export const makeStyles = (t: Theme) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: t.bg,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 120,
  },
  // The header lives inside the scroll view, which already carries the gutter.
  screenHeader: { paddingHorizontal: 0 },
  section: { marginTop: spacing.xl },

  /* EMPTY STATE */
  emptyState: {
    backgroundColor: t.card,
    padding: 32,
    borderRadius: radii.xl,
    alignItems: "center",
    borderWidth: 1,
    borderColor: t.border,
  },
  emptyStateTitle: {
    fontSize: 17,
    fontFamily: fonts.displayExtrabold,
    color: t.text,
    marginTop: 14,
  },
  emptyStateText: {
    fontSize: 14,
    color: t.textSecondary,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 20,
  },

  /* ACTIVE PLAN — premium spotlight card */
  activeCard: {
    backgroundColor: t.surface,
    borderRadius: radii.lg,
    padding: spacing.xl,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: t.border,
  },
  activeCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  planName: { ...typeScale.title, color: t.text },
  planPrice: {
    fontSize: 16,
    fontFamily: fonts.displayBold,
    color: t.accent,
    marginTop: 4,
  },
  planInfo: {
    fontSize: 14,
    color: t.textSecondary,
    marginTop: 6,
  },
  owedBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 14,
    padding: 12,
    borderRadius: radii.md,
    backgroundColor: t.highlightTint,
  },
  owedBoxOverdue: { backgroundColor: t.dangerTint },
  requestBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 14,
    padding: 12,
    borderRadius: radii.md,
    backgroundColor: t.warningTint,
  },
  requestTitle: { fontFamily: fonts.bold, fontSize: 14.5, color: t.text },
  requestSub: { fontFamily: fonts.medium, fontSize: 12.5, color: t.textSecondary, lineHeight: 17 },
  requestReason: { fontFamily: fonts.medium, fontSize: 12.5, color: t.textTertiary, fontStyle: "italic", marginTop: 2 },
  owedTitle: { fontFamily: fonts.bold, fontSize: 15, color: t.text },
  owedSub: { fontFamily: fonts.medium, fontSize: 12.5, color: t.textSecondary },
  invoicesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: t.border,
    backgroundColor: t.surface,
  },
  invoicesTitle: { fontFamily: fonts.bold, fontSize: 15, color: t.text },
  invoicesSub: { fontFamily: fonts.medium, fontSize: 12.5, color: t.textSecondary, marginTop: 1 },
  invoicesBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: t.highlight,
    alignItems: "center",
    justifyContent: "center",
  },
  invoicesBadgeText: { fontFamily: fonts.bold, fontSize: 12, color: t.onHighlight },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
  },

  /* AVAILABLE PLAN CARDS */
  availableCard: {
    backgroundColor: t.surface,
    borderRadius: radii.lg,
    padding: spacing.xl,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: t.border,
  },
  availablePlanName: { ...typeScale.headline, color: t.text },
  availablePlanPrice: {
    fontSize: 26,
    fontFamily: fonts.displayExtrabold,
    color: t.text,
    marginTop: 8,
    letterSpacing: -0.5,
  },
  subscribeButton: { marginTop: 18 },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: t.bg,
  },
});
