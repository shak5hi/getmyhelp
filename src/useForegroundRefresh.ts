import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { useNotifications } from "./NotificationContext";

/**
 * Keep a screen current without the resident having to pull or restart.
 * While this screen is focused, `refresh` re-runs when:
 *
 *  - the app returns to the foreground. If the app was closed mid-payment,
 *    Razorpay's webhook settles the invoice server-side; this is how the
 *    screen catches up.
 *  - a live notification arrives over the socket: the admin approved a
 *    cancellation or absence credit, assigned a substitute, put the maid on
 *    leave, and so on.
 *
 * An unfocused screen skips live updates; its own focus refetch covers it.
 * Pass a quiet refresh (no full-screen spinner): these fire unprompted.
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

  const { dataVersion } = useNotifications();
  const isFocused = useIsFocused();
  const seen = useRef(dataVersion);
  useEffect(() => {
    if (dataVersion === seen.current) return;
    seen.current = dataVersion;
    if (isFocused) latest.current();
  }, [dataVersion, isFocused]);
}
