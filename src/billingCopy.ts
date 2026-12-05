import type { StatusTone } from "../components/ui/StatusPill";
import type { CustomerInvoice, InvoiceType } from "./api/billingApi";

/** ₹999, ₹1,299, ₹1.50: Indian grouping, paise only when there are any. */
export const rupees = (n: number | null | undefined) => {
  const v = Number(n ?? 0);
  const whole = Number.isInteger(v);
  return `₹${v.toLocaleString("en-IN", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  })}`;
};

// "2026-12-08" is a calendar date, not an instant: parse it as local so it
// never shifts a day in a timezone behind UTC.
const toDate = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(s);
};

/** The backend's naive datetimes are UTC; mark them so they convert to local time. */
export const fromUtc = (s: string) => (/(Z|[+-]\d\d:?\d\d)$/.test(s) ? s : `${s}Z`);

/** "8 Dec" */
export const shortDate = (s?: string | null) =>
  s ? toDate(s).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "";

/** "8 Dec 2026" */
export const longDate = (s?: string | null) =>
  s ? toDate(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";

/** "8 Dec 2026, 1:20 pm" */
export const dateTime = (s?: string | null) =>
  s
    ? new Date(s).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";

/** Label and tone for an invoice, per the contract's status table. */
export function invoiceStatus(inv: Pick<CustomerInvoice, "status" | "is_overdue" | "due_date">): {
  label: string;
  tone: StatusTone;
} {
  switch (inv.status) {
    case "pending":
      return inv.is_overdue
        ? { label: "Overdue", tone: "danger" }
        : { label: inv.due_date ? `Unpaid · due ${shortDate(inv.due_date)}` : "Unpaid", tone: "warning" };
    case "paid":
      return { label: "Paid", tone: "success" };
    case "partially_paid":
      return { label: "Partly paid", tone: "warning" };
    case "refund_due":
      return { label: "Refund pending", tone: "info" };
    case "refunded":
      return { label: "Refunded", tone: "neutral" };
    case "cancelled":
      return { label: "Cancelled", tone: "neutral" };
    default:
      return { label: String(inv.status ?? "—"), tone: "neutral" };
  }
}

export const paymentMethodLabel = (method?: string | null) => {
  switch (method) {
    case "offline":
      return "Offline (paid to the society)";
    case "upi":
      return "UPI";
    case "card":
      return "Card";
    case "netbanking":
      return "Net banking";
    case "wallet":
      return "Wallet";
    default:
      return "Online";
  }
};

export const invoiceTypeLabel = (t?: InvoiceType | null) => {
  switch (t) {
    case "new":
      return "New plan";
    case "renewal":
      return "Renewal";
    case "upgrade":
      return "Upgrade";
    case "downgrade":
      return "Downgrade";
    default:
      return "Invoice";
  }
};
