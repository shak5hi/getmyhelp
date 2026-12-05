import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

/**
 * Re-run `refresh` when the app returns to the foreground while this screen
 * is focused. If the app was closed mid-payment, Razorpay's webhook settles
 * the invoice server-side; this is how the screen catches up.
 */
export function useForegroundRefresh(refresh: () => void) {
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      let prev = AppState.currentState;
      const sub = AppState.addEventListener("change", (next) => {
        if (/inactive|background/.test(prev) && next === "active") latest.current();
        prev = next;
      });
      return () => sub.remove();
    }, [])
  );
}
