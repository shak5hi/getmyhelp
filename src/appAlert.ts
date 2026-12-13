/**
 * In-app replacement for React Native's `Alert.alert`, with the same call
 * signature, drawn in the app's own style by <AppAlertHost /> (mounted once at
 * the root) instead of the grey system dialog.
 *
 * Alerts queue: one raised from another's button (e.g. "Request sent" after
 * "Yes, request") shows once the first has closed.
 */
export type AppAlertButton = {
  text?: string;
  onPress?: () => void;
  style?: "default" | "cancel" | "destructive";
};

export type AppAlertRequest = {
  id: number;
  title: string;
  message?: string;
  buttons: AppAlertButton[];
};

let queue: AppAlertRequest[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function appAlert(title: string, message?: string, buttons?: AppAlertButton[]): void {
  queue = [...queue, { id: nextId++, title, message, buttons: buttons?.length ? buttons : [{ text: "" }] /* "" shows as OK, in the app's language */ }];
  emit();
}

/** For the host: the alert on screen now (the head of the queue). */
export const currentAlert = (): AppAlertRequest | null => queue[0] ?? null;

/** For the host: close the current alert, then run the chosen button's action. */
export function resolveAlert(id: number, button?: AppAlertButton): void {
  if (queue[0]?.id !== id) return;
  queue = queue.slice(1);
  emit();
  // After the queue moves on, so an alert raised by onPress lands behind it.
  button?.onPress?.();
}

export function subscribeAlerts(l: () => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
