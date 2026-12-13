import type { StatusTone } from "../components/ui/StatusPill";
import type { CustomerInvoice, InvoiceType } from "./api/billingApi";
import type { T } from "./translate";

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

// Dates take the translator for its locale: "8 Dec" in English, "8 दिस॰" in Hindi.

/** "8 Dec" */
export const shortDate = (s: string | null | undefined, t: T) =>
  s ? toDate(s).toLocaleDateString(t.locale, { day: "numeric", month: "short" }) : "";

/** "8 Dec 2026" */
export const longDate = (s: string | null | undefined, t: T) =>
  s ? toDate(s).toLocaleDateString(t.locale, { day: "numeric", month: "short", year: "numeric" }) : "";

/** "8 Dec 2026, 1:20 pm" */
export const dateTime = (s: string | null | undefined, t: T) =>
  s
    ? new Date(s).toLocaleString(t.locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";

/** Label and tone for an invoice, per the contract's status table. */
export function invoiceStatus(inv: Pick<CustomerInvoice, "status" | "is_overdue" | "due_date">, t: T): {
  label: string;
  tone: StatusTone;
} {
  switch (inv.status) {
    case "pending":
      return inv.is_overdue
        ? { label: t("billing.overdue"), tone: "danger" }
        : { label: inv.due_date ? t("billing.unpaidDue", { date: shortDate(inv.due_date, t) }) : t("billing.unpaid"), tone: "warning" };
    case "paid":
      return { label: t("billing.paid"), tone: "success" };
    case "partially_paid":
      return { label: t("billing.partlyPaid"), tone: "warning" };
    case "refund_due":
      return { label: t("billing.refundPending"), tone: "info" };
    case "refunded":
      return { label: t("billing.refunded"), tone: "neutral" };
    case "cancelled":
      return { label: t("billing.cancelled"), tone: "neutral" };
    default:
      return { label: String(inv.status ?? "—"), tone: "neutral" };
  }
}

export const paymentMethodLabel = (method: string | null | undefined, t: T) => {
  switch (method) {
    case "offline":
      return t("billing.methodOffline");
    case "upi":
      return t("billing.methodUpi");
    case "card":
      return t("billing.methodCard");
    case "netbanking":
      return t("billing.methodNetbanking");
    case "wallet":
      return t("billing.methodWallet");
    default:
      return t("billing.methodOnline");
  }
};

export const invoiceTypeLabel = (type: InvoiceType | null | undefined, t: T) => {
  switch (type) {
    case "new":
      return t("billing.typeNew");
    case "renewal":
      return t("billing.typeRenewal");
    case "upgrade":
      return t("billing.typeUpgrade");
    case "downgrade":
      return t("billing.typeDowngrade");
    default:
      return t("billing.typeInvoice");
  }
};
