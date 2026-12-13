import { useSyncExternalStore } from "react";
import { View } from "react-native";
import ConfirmDialog, { DialogActions, DialogMessage, DialogTitle } from "./ConfirmDialog";
import PrimaryButton, { ButtonVariant } from "../PrimaryButton";
import { spacing } from "../../constants/tokens";
import { AppAlertButton, currentAlert, resolveAlert, subscribeAlerts } from "../../src/appAlert";
import { useT } from "../../src/useT";

/**
 * Draws `appAlert(...)` calls with the app's dialog: same card, type and
 * buttons as every other confirmation. Mount once, near the root.
 */
export default function AppAlertHost() {
  const alert = useSyncExternalStore(subscribeAlerts, currentAlert);
  const t = useT();
  const buttons = alert?.buttons ?? [];
  // Dismissing (backdrop / Back) means "cancel" — only offered when there is
  // a cancel button, or a lone OK that does nothing.
  const cancel = buttons.find((b) => b.style === "cancel");
  const dismissable = !!cancel || (buttons.length === 1 && !buttons[0].onPress);

  const variantFor = (b: AppAlertButton, i: number): ButtonVariant => {
    if (b.style === "destructive") return "danger";
    if (b.style === "cancel") return "ghost";
    // The last non-cancel button is the main action; any others are secondary.
    return i === buttons.length - 1 ? "primary" : "secondary";
  };

  // Cancel first, the confirming action last (right-hand / bottom).
  const ordered = [...buttons].sort((a, b) => Number(b.style === "cancel") - Number(a.style === "cancel"));
  const stacked = ordered.length > 2;

  const render = (b: AppAlertButton, i: number) => (
    <PrimaryButton
      key={`${b.text}-${i}`}
      title={b.text || t("common.ok")}
      size="md"
      variant={variantFor(b, buttons.indexOf(b))}
      onPress={() => alert && resolveAlert(alert.id, b)}
      style={stacked ? { alignSelf: "stretch" } : undefined}
    />
  );

  return (
    <ConfirmDialog
      visible={!!alert}
      onClose={() => {
        if (alert && dismissable) resolveAlert(alert.id, cancel);
      }}
    >
      {alert && (
        <>
          <DialogTitle>{alert.title}</DialogTitle>
          {alert.message ? <DialogMessage>{alert.message}</DialogMessage> : <View style={{ height: spacing.sm }} />}
          {stacked ? (
            <View style={{ gap: spacing.sm }}>{[...ordered].reverse().map(render)}</View>
          ) : (
            <DialogActions>{ordered.map(render)}</DialogActions>
          )}
        </>
      )}
    </ConfirmDialog>
  );
}
