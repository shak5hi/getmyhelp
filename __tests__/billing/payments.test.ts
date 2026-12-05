import RazorpayCheckout from "react-native-razorpay";
import { payWithRazorpay } from "../../src/payments";
import { verifyPayment, CheckoutResponse } from "../../src/api/billingApi";

jest.mock("react-native-razorpay", () => ({ __esModule: true, default: { open: jest.fn() } }));
jest.mock("expo-sharing", () => ({ shareAsync: jest.fn() }));
jest.mock("expo-file-system", () => ({ File: jest.fn(), Paths: {} }));
jest.mock("../../src/api/client", () => ({ getToken: jest.fn(async () => "t") }));
jest.mock("../../src/api/billingApi", () => ({
  verifyPayment: jest.fn(),
  invoicePdfPath: (id: string) => `/customer/invoices/${id}/pdf`,
}));

const open = RazorpayCheckout.open as jest.Mock;
const verify = verifyPayment as jest.Mock;

const order = (over: Partial<CheckoutResponse> = {}): CheckoutResponse => ({
  subscription_id: "s1",
  subscription_status: "pending_payment",
  invoice_id: "i1",
  invoice_number: "INV-2026-00001",
  amount: 999,
  amount_paise: 99900,
  currency: "INR",
  razorpay_order_id: "order_1",
  razorpay_key_id: "rzp_test_x",
  customer_name: "Asha",
  customer_email: null,
  customer_phone: "9810000000",
  ...over,
});

beforeEach(() => jest.clearAllMocks());

test("nothing payable skips Checkout", async () => {
  expect(await payWithRazorpay(order({ razorpay_order_id: null }))).toEqual({ kind: "free" });
  expect(open).not.toHaveBeenCalled();
});

test("passes the order to Checkout and verifies the three values", async () => {
  open.mockResolvedValue({ razorpay_payment_id: "pay_1", razorpay_order_id: "order_1", razorpay_signature: "sig" });
  const sub = { id: "s1", status: "active", plan_name: "Monthly Help", end_date: "2027-01-05" };
  verify.mockResolvedValue(sub);
  expect(await payWithRazorpay(order())).toEqual({ kind: "paid", subscription: sub });
  expect(open).toHaveBeenCalledWith(
    expect.objectContaining({ key: "rzp_test_x", order_id: "order_1", amount: 99900, description: "INV-2026-00001" })
  );
  // null email must not reach Checkout as "null"
  expect(open.mock.calls[0][0].prefill.email).toBeUndefined();
  expect(verify).toHaveBeenCalledWith({
    razorpay_order_id: "order_1",
    razorpay_payment_id: "pay_1",
    razorpay_signature: "sig",
  });
});

test("a failed verify is reported as unverified, not as a failed payment", async () => {
  open.mockResolvedValue({ razorpay_payment_id: "pay_1", razorpay_signature: "sig" });
  verify.mockRejectedValue(new Error("network"));
  expect(await payWithRazorpay(order())).toEqual({ kind: "unverified" });
  expect(verify.mock.calls[0][0].razorpay_order_id).toBe("order_1");
});

test("closing Checkout is a cancel, and nothing is verified", async () => {
  open.mockRejectedValue({ code: 2, description: "Payment cancelled by user" });
  expect(await payWithRazorpay(order())).toEqual({ kind: "cancelled" });
  expect(verify).not.toHaveBeenCalled();
});

test("reads the reason out of Razorpay's JSON error description", async () => {
  open.mockRejectedValue({
    code: 0,
    description: JSON.stringify({ error: { description: "Payment was declined by the bank", reason: "payment_failed" } }),
  });
  expect(await payWithRazorpay(order())).toEqual({ kind: "failed", message: "Payment was declined by the bank" });
});

test("JSON cancel reason counts as a cancel", async () => {
  open.mockRejectedValue({
    code: 0,
    description: JSON.stringify({ error: { description: "Payment processing cancelled by user", reason: "payment_cancelled" } }),
  });
  expect((await payWithRazorpay(order())).kind).toBe("cancelled");
});
