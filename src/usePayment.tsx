import React, { useCallback, useEffect, useRef, useState } from "react";

import { Href, usePathname, useRouter } from "expo-router";
import { ApiError, errorMessage } from "./api/client";
import { getInvoice, type CheckoutResponse, type PaidSubscription } from "./api/billingApi";
import { getMySubscriptions } from "./api/subscriptionApi";
import { payWithRazorpay } from "./payments";
import { PaymentResult, PaymentResultState } from "../components/PaymentResult";
import { appAlert } from "./appAlert";
import { useT } from "./useT";

const POLL_EVERY_MS = 3000;
const POLL_FOR_MS = 30000;

type Attempt = { key: string; getOrder: () => Promise<CheckoutResponse>; order: CheckoutResponse };

/**
 * The whole pay flow for one button: get an order (checkout or invoice-pay),
 * open Razorpay, verify, then show the result screen and refresh.
 *
 * The green success screen appears only once the server says so: straight
 * away when verify succeeds, or after polling if verify failed or timed out
 * (Razorpay's webhook settles it). Nothing here marks a plan active itself.
 *
 * `busy` is the key of the payment in flight, so a screen with several Pay
 * buttons can spin the right one and disable the rest. Render `resultView`
 * once anywhere in the screen.
 *
 * `leaveTo`: where Done goes when paying from outside the subscriptions tab.
 */
export function usePayment(refresh: () => void, options: { leaveTo?: Href } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const t = useT();
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<PaymentResultState | null>(null);
  const busyRef = useRef(false);
  const attempt = useRef<Attempt | null>(null);
  const pollToken = useRef(0); // bump to stop a running poll

  useEffect(() => () => void pollToken.current++, []);

  const showSuccess = useCallback((order: CheckoutResponse, sub: PaidSubscription | null) => {
    setResult({
      phase: "success",
      amount: order.amount,
      invoiceNumber: order.invoice_number,
      planName: sub?.plan_name ?? null,
      endDate: sub?.end_date ? sub.end_date.slice(0, 10) : null,
    });
  }, []);

  // Poll until the invoice is paid and its subscription is active, then go green.
  const confirm = useCallback(
    async (order: CheckoutResponse) => {
      const token = ++pollToken.current;
      setResult({ phase: "confirming" });
      const deadline = Date.now() + POLL_FOR_MS;
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, POLL_EVERY_MS));
        if (token !== pollToken.current) return;
        try {
          const invoice = await getInvoice(order.invoice_id);
          if (invoice.status === "paid") {
            const subs: PaidSubscription[] = (await getMySubscriptions())?.data?.items ?? [];
            const sub = subs.find((s) => s.id === order.subscription_id) ?? null;
            if (token !== pollToken.current) return;
            if (!sub || sub.status === "active") {
              showSuccess(order, sub);
              return;
            }
          }
        } catch {
          // Offline for a moment; keep trying until the deadline.
        }
      }
      if (token === pollToken.current) setResult({ phase: "pending" });
    },
    [showSuccess]
  );

  const pay = useCallback(
    async (key: string, getOrder: () => Promise<CheckoutResponse>) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(key);
      try {
        let order: CheckoutResponse;
        try {
          order = await getOrder();
        } catch (err) {
          const msg = errorMessage(err, t("payment.startError"));
          if (err instanceof ApiError && /^incomplete (profile|location)/i.test(msg)) {
            appAlert(t("payment.finishProfile"), msg, [
              { text: t("payment.notNow"), style: "cancel" },
              { text: t("payment.openProfile"), onPress: () => router.push("/(tabs)/profile") },
            ]);
          } else {
            appAlert(t("payment.startErrorTitle"), msg);
            // "Invoice is paid" / "is cancelled": the screen is out of date.
            if (err instanceof ApiError && err.status === 422) refresh();
          }
          return;
        }

        attempt.current = { key, getOrder, order };
        const outcome = await payWithRazorpay(order);
        switch (outcome.kind) {
          case "free":
            appAlert(t("payment.allSetTitle"), t("payment.allSetText"));
            refresh();
            break;
          case "paid":
            showSuccess(order, outcome.subscription);
            refresh();
            break;
          case "unverified":
            confirm(order);
            break;
          case "failed":
            setResult({ phase: "failed", cancelled: false, message: outcome.message });
            refresh(); // the failed attempt now shows on the invoice
            break;
          case "cancelled":
            setResult({ phase: "failed", cancelled: true });
            break;
        }
      } finally {
        busyRef.current = false;
        setBusy(null);
      }
    },
    [confirm, refresh, router, showSuccess, t]
  );

  const close = useCallback(() => {
    pollToken.current++;
    setResult(null);
    refresh();
  }, [refresh]);

  const onDone = useCallback(() => {
    close();
    if (options.leaveTo) router.dismissTo(options.leaveTo);
  }, [close, options.leaveTo, router]);

  const onViewInvoice = useCallback(() => {
    const id = attempt.current?.order.invoice_id;
    close();
    if (id && pathname !== `/invoices/${id}`) router.push(`/invoices/${id}`);
  }, [close, pathname, router]);

  const onRetry = useCallback(() => {
    const a = attempt.current;
    setResult(null);
    // Same invoice, same order: the server reuses it.
    if (a) pay(a.key, a.getOrder);
  }, [pay]);

  const resultView = (
    <PaymentResult state={result} onDone={onDone} onViewInvoice={onViewInvoice} onRetry={onRetry} />
  );

  return { pay, busy, resultView };
}
