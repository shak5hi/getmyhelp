import { useCallback, useState } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import { ApiError, errorMessage } from "./api/client";
import type { CheckoutResponse } from "./api/billingApi";
import { payWithRazorpay } from "./payments";
import { rupees } from "./billingCopy";

/**
 * The whole pay flow for one button: get an order (checkout or invoice-pay),
 * open Razorpay, verify, then tell the resident what happened and refresh.
 *
 * `busy` is the key of the payment in flight, so a screen with several Pay
 * buttons can spin the right one and disable the rest.
 */
export function usePayment(refresh: () => void) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  const pay = useCallback(
    async (key: string, getOrder: () => Promise<CheckoutResponse>) => {
      if (busy) return;
      setBusy(key);
      try {
        let order: CheckoutResponse;
        try {
          order = await getOrder();
        } catch (err) {
          const msg = errorMessage(err, "Couldn't start the payment. Please try again.");
          if (err instanceof ApiError && /^incomplete (profile|location)/i.test(msg)) {
            Alert.alert("Finish your profile", msg, [
              { text: "Not now", style: "cancel" },
              { text: "Open profile", onPress: () => router.push("/(tabs)/profile") },
            ]);
          } else {
            Alert.alert("Couldn't start the payment", msg);
            // "Invoice is paid" / "is cancelled": the screen is out of date.
            if (err instanceof ApiError && err.status === 422) refresh();
          }
          return;
        }

        const outcome = await payWithRazorpay(order);
        switch (outcome.kind) {
          case "free":
            Alert.alert("You're all set", "Your plan is active.");
            break;
          case "paid":
            Alert.alert(
              "Payment successful",
              `${rupees(order.amount)} received for ${order.invoice_number}. Your plan is updated.`
            );
            break;
          case "unverified":
            // Razorpay's webhook settles it server-side; don't ask them to pay again.
            Alert.alert(
              "Payment received",
              "We're confirming it with the bank. Your plan will update in a moment."
            );
            setTimeout(refresh, 4000);
            break;
          case "failed":
            Alert.alert("Payment failed", `${outcome.message}\n\nYou can try again.`);
            break;
          case "cancelled":
            break;
        }
        refresh();
      } finally {
        setBusy(null);
      }
    },
    [busy, refresh, router]
  );

  return { pay, busy };
}
