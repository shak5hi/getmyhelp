import { invoiceStatus, paymentMethodLabel, rupees, shortDate } from "../../src/billingCopy";

test("rupees: Indian grouping, paise only when present", () => {
  expect(rupees(999)).toBe("₹999");
  expect(rupees(129900)).toBe("₹1,29,900");
  expect(rupees(1.5)).toBe("₹1.50");
  expect(rupees(null)).toBe("₹0");
});

test("a calendar date never shifts a day", () => {
  expect(shortDate("2026-12-08")).toMatch(/^8 Dec/);
  expect(shortDate(null)).toBe("");
});

test("invoice status follows the contract table", () => {
  expect(invoiceStatus({ status: "pending", is_overdue: false, due_date: "2026-12-08" })).toEqual({
    label: expect.stringMatching(/^Unpaid · due 8 Dec/),
    tone: "warning",
  });
  expect(invoiceStatus({ status: "pending", is_overdue: true, due_date: "2026-12-08" })).toEqual({ label: "Overdue", tone: "danger" });
  expect(invoiceStatus({ status: "paid", is_overdue: false, due_date: null }).tone).toBe("success");
  expect(invoiceStatus({ status: "refund_due", is_overdue: false, due_date: null }).label).toBe("Refund pending");
  expect(invoiceStatus({ status: "cancelled", is_overdue: false, due_date: null }).tone).toBe("neutral");
});

test("payment method labels, with Online as the fallback", () => {
  expect(paymentMethodLabel("offline")).toBe("Offline (paid to the society)");
  expect(paymentMethodLabel("netbanking")).toBe("Net banking");
  expect(paymentMethodLabel("emandate")).toBe("Online");
  expect(paymentMethodLabel(null)).toBe("Online");
});

test("fromUtc marks naive backend datetimes as UTC and leaves zoned ones alone", () => {
  const { fromUtc } = require("../../src/billingCopy");
  expect(fromUtc("2026-12-05T20:00:00")).toBe("2026-12-05T20:00:00Z");
  expect(fromUtc("2026-12-05T20:00:00Z")).toBe("2026-12-05T20:00:00Z");
  expect(fromUtc("2026-12-05T20:00:00+05:30")).toBe("2026-12-05T20:00:00+05:30");
});
