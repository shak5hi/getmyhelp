import RazorpayCheckout from "react-native-razorpay";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";
import config from "./config";
import { getToken } from "./api/client";
import { CheckoutResponse, invoicePdfPath, PaidSubscription, verifyPayment } from "./api/billingApi";

/**
 * Pay an order from checkout or invoice-pay with Razorpay, then verify it.
 *
 *   free       nothing was payable; the plan is already active
 *   paid       Checkout succeeded and the server verified it; carries the
 *              refreshed subscription verify returns
 *   cancelled  the resident closed Checkout
 *   failed     Checkout reported a failure (shown in invoice detail as an attempt)
 *   unverified Checkout succeeded but verify failed or timed out: Razorpay's webhook still
 *              settles it on the server, so refresh rather than ask them to pay again
 *
 * Nothing is sent to the server for a failed or cancelled Checkout: the invoice
 * stays pending and the next attempt reuses the same order.
 */
export type PayOutcome =
  | { kind: "free" }
  | { kind: "paid"; subscription: PaidSubscription | null }
  | { kind: "cancelled" }
  | { kind: "failed"; message?: string }
  | { kind: "unverified" };

export async function payWithRazorpay(order: CheckoutResponse): Promise<PayOutcome> {
  if (!order.razorpay_order_id || !order.razorpay_key_id) return { kind: "free" };

  let result: { razorpay_payment_id: string; razorpay_order_id?: string; razorpay_signature: string };
  try {
    result = await RazorpayCheckout.open({
      key: order.razorpay_key_id,
      order_id: order.razorpay_order_id,
      amount: order.amount_paise,
      currency: order.currency || "INR",
      name: "GetMyHelp",
      description: order.invoice_number,
      prefill: {
        name: order.customer_name ?? undefined,
        email: order.customer_email ?? undefined,
        contact: order.customer_phone ?? undefined,
      },
      theme: { color: "#5A2CA0" },
    });
  } catch (err: any) {
    return describeCheckoutError(err);
  }

  try {
    const subscription = await withTimeout(
      verifyPayment({
        razorpay_order_id: result.razorpay_order_id ?? order.razorpay_order_id,
        razorpay_payment_id: result.razorpay_payment_id,
        razorpay_signature: result.razorpay_signature,
      }),
      VERIFY_TIMEOUT_MS
    );
    return { kind: "paid", subscription: subscription ?? null };
  } catch {
    return { kind: "unverified" };
  }
}

const VERIFY_TIMEOUT_MS = 15000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); }
    );
  });
}

// Razorpay's error `description` is sometimes plain text and sometimes a JSON
// string ({"error":{"description":…,"reason":…}}). Code 2 / reason
// "payment_cancelled" is the resident closing Checkout.
function describeCheckoutError(err: any): PayOutcome {
  let description: string = err?.description ?? "";
  let reason = "";
  try {
    const parsed = JSON.parse(description);
    description = parsed?.error?.description ?? description;
    reason = parsed?.error?.reason ?? "";
  } catch {
    // plain text
  }
  const text = `${description} ${reason}`.toLowerCase();
  if (err?.code === 2 || text.includes("cancel")) return { kind: "cancelled" };
  // No description: the failure screen's own title says it, in the app's language.
  return { kind: "failed", message: description || undefined };
}

/** Download an invoice PDF with the Bearer token and open the share sheet. */
export async function shareInvoicePdf(invoiceId: string, invoiceNumber: string) {
  const token = await getToken();
  const safeName = invoiceNumber.replace(/[^A-Za-z0-9_-]/g, "_") || "invoice";
  const file = await File.downloadFileAsync(
    `${config.apiUrl}${invoicePdfPath(invoiceId)}`,
    new File(Paths.cache, `${safeName}.pdf`),
    { headers: token ? { Authorization: `Bearer ${token}` } : {}, idempotent: true }
  );
  await Sharing.shareAsync(file.uri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
    dialogTitle: invoiceNumber,
  });
}
