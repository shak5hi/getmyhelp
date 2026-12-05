import { apiGet, apiPost } from "./client";

/**
 * Subscription payments and invoices. Contract: PAYMENTS_API_CONTRACT.md in the
 * getmyhelp-admin repo. The rule: a subscription starts only when its invoice
 * is paid; every new plan, renewal or plan change raises an invoice.
 */

export type InvoiceStatus =
  | "pending"
  | "paid"
  | "partially_paid"
  | "refund_due"
  | "refunded"
  | "cancelled";

export type InvoiceType = "new" | "renewal" | "upgrade" | "downgrade" | "other";

/** What checkout and invoice-pay return: everything Razorpay Checkout needs. */
export interface CheckoutResponse {
  subscription_id: string;
  subscription_status: string; // "pending_payment", or "active" if nothing was payable
  invoice_id: string;
  invoice_number: string;
  amount: number; // rupees, for display
  amount_paise: number;
  currency: string;
  razorpay_order_id: string | null; // null when nothing is payable
  razorpay_key_id: string | null;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
}

/** Owed on a subscription; `null` on the subscription when nothing is owed. */
export interface PendingInvoice {
  id: string;
  invoice_number: string;
  invoice_type: InvoiceType;
  description: string | null;
  total_amount: number;
  due_date: string | null; // "YYYY-MM-DD"
  is_overdue: boolean;
}

export interface CustomerInvoice {
  id: string;
  invoice_number: string;
  subscription_id: string | null;
  invoice_type: InvoiceType;
  description: string | null;
  plan_name: string | null;
  amount: number;
  tax_amount: number;
  total_amount: number;
  list_price: number | null; // only when discounted
  discount_note: string | null;
  status: InvoiceStatus;
  is_overdue: boolean;
  can_pay: boolean;
  due_date: string | null;
  paid_at: string | null;
  created_at: string;
  period_start: string | null;
  period_end: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  payment_method: string | null;
}

export interface InvoicePayment {
  id: string;
  amount: number;
  method: string | null;
  status: "success" | "failed" | "pending";
  paid_at: string | null;
  created_at: string;
  failure_reason: string | null;
  reference: string | null; // Razorpay payment id
}

export interface Party {
  name: string | null;
  phone: string | null;
  address: string | null;
}

export interface InvoiceDetail extends CustomerInvoice {
  bill_to: Party | null;
  seller: Party | null;
  payments: InvoicePayment[];
}

export interface InvoiceList {
  items: CustomerInvoice[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
  pending_count: number;
  pending_amount: number;
}

export type InvoiceFilter = "all" | "pending" | "paid" | "refunds";

/** The fields of SubscriptionResponse the payment screens read. */
export interface PaidSubscription {
  id: string;
  status: string;
  plan_name: string | null;
  end_date: string | null;
  pending_invoice?: PendingInvoice | null;
}

type Envelope<T> = { message?: string; data: T };

/** Start paying for a plan the resident picked. Safe to retry for the same plan. */
export const checkoutPlan = async (planId: string) =>
  (await apiPost<Envelope<CheckoutResponse>>("/customer/subscriptions/checkout", { plan_id: planId })).data;

/** Get an order for an existing invoice (admin-assigned plan, renewal, retry). */
export const payInvoice = async (invoiceId: string) =>
  (await apiPost<Envelope<CheckoutResponse>>(`/customer/invoices/${invoiceId}/pay`)).data;

/** Confirm a Checkout success with the server. Idempotent. */
export const verifyPayment = async (body: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}) => (await apiPost<Envelope<PaidSubscription>>("/customer/payments/verify", body)).data;

export const getInvoices = async (status: InvoiceFilter = "all", page = 1, pageSize = 20) =>
  (await apiGet<Envelope<InvoiceList>>(
    `/customer/invoices?status=${status}&page=${page}&page_size=${pageSize}`
  )).data;

export const getInvoice = async (invoiceId: string) =>
  (await apiGet<Envelope<InvoiceDetail>>(`/customer/invoices/${invoiceId}`)).data;

/** Relative path of the PDF; it needs the Bearer token, so it can't be a plain link. */
export const invoicePdfPath = (invoiceId: string) => `/customer/invoices/${invoiceId}/pdf`;
