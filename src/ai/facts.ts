import { getMySubscriptions } from "../api/subscriptionApi";
import { getTodaysProviders, getAttendanceHistory, normalizeStatus } from "../api/attendanceApi";
import { resolveRenewalInfo } from "../subscriptionCopy";
import { formatSchedule } from "../schedule";
import { isScheduledToday } from "../../components/TodaysHelp";

/**
 * What Ask AI knows about this resident: only what the app already shows them,
 * fetched from the same endpoints the Home screen uses. Nothing here leaves the
 * phone — it goes into the on-device model's prompt and the quick answers.
 */
export type Maid = {
  name: string;
  services: string;
  schedule: string | null;
  dueToday: boolean;
  todayStatus: "present" | "absent" | "late" | null;
  onLeave: boolean;
  coveringFor: string | null;
  coveredBy: string | null;
};

export type Facts = {
  today: string;
  plan: {
    name: string;
    status: string;
    endDate: string | null;
    daysLeft: number | null;
    autoRenew: boolean | null;
    cancellationRequested: boolean;
    absenceCreditRequested: boolean;
  } | null;
  unpaid: { count: number; total: number; overdue: boolean };
  maids: Maid[];
  month: { present: number; absent: number; late: number } | null;
};

const fmtDate = (d: Date) => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export async function gatherFacts(): Promise<Facts> {
  const facts: Facts = { today: fmtDate(new Date()), plan: null, unpaid: { count: 0, total: 0, overdue: false }, maids: [], month: null };

  const [subs, today, history] = await Promise.allSettled([
    getMySubscriptions(),
    getTodaysProviders(),
    getAttendanceHistory(`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`),
  ]);

  if (subs.status === "fulfilled") {
    const list: any[] = subs.value?.data?.items ?? [];
    const sub = list.find((x) => x.status === "active") ?? list.find((x) => x.status === "pending_payment");
    if (sub) {
      const { endDate, daysRemaining, autoRenew } = resolveRenewalInfo(sub);
      const open: any[] = sub.open_requests ?? [];
      facts.plan = {
        name: (sub.plan?.name || sub.plan_name || "Your plan").replace(/_/g, " "),
        status: sub.status === "pending_payment" ? "awaiting payment" : "active",
        endDate: endDate ? fmtDate(endDate) : null,
        daysLeft: daysRemaining != null ? Math.max(0, daysRemaining) : null,
        autoRenew,
        cancellationRequested: open.some((r) => r.request_type === "cancellation"),
        absenceCreditRequested: open.some((r) => r.request_type === "absence_credit"),
      };
    }
    const owed = list.map((x) => x.pending_invoice).filter(Boolean);
    facts.unpaid = {
      count: owed.length,
      total: owed.reduce((n: number, i: any) => n + (Number(i.total_amount) || 0), 0),
      overdue: owed.some((i: any) => i.is_overdue),
    };
  }

  if (today.status === "fulfilled") {
    const rows: any[] = Array.isArray(today.value?.data) ? today.value.data : [];
    const nameOf = (p: any) => `${p?.first_name ?? ""} ${p?.last_name ?? ""}`.trim() || "Your help";
    const byId = new Map<string, Maid>();
    const coverFor = new Map<string, string>();
    for (const r of rows) {
      if (r.substitute_for) coverFor.set(r.substitute_for, nameOf(r.provider));
    }
    for (const r of rows) {
      const id = r.provider?.id;
      if (!id || byId.has(id)) continue;
      byId.set(id, {
        name: nameOf(r.provider),
        services: (r.assigned_services ?? []).join(", ") || "home help",
        schedule: formatSchedule(r),
        dueToday: isScheduledToday(r),
        todayStatus: normalizeStatus(r.status),
        onLeave: !!r.on_leave,
        coveringFor: r.substitute_for_name ?? null,
        coveredBy: coverFor.get(id) ?? null,
      });
    }
    facts.maids = Array.from(byId.values());
  }

  if (history.status === "fulfilled") {
    const h = history.value?.data;
    if (h) facts.month = { present: Number(h.total_present) || 0, absent: Number(h.total_absent) || 0, late: Number(h.total_late) || 0 };
  }

  return facts;
}

/** The facts as short lines for the model's prompt. */
export function factsToText(f: Facts): string {
  const lines = [`Today is ${f.today}.`];
  if (f.plan) {
    const p = f.plan;
    lines.push(
      `Plan: ${p.name}, ${p.status}.` +
        (p.endDate ? ` Ends ${p.endDate}.` : "") +
        (p.daysLeft != null ? ` ${p.daysLeft} days left.` : "") +
        (p.autoRenew != null ? ` Auto-renew ${p.autoRenew ? "on" : "off"}.` : "")
    );
    if (p.cancellationRequested) lines.push("A cancellation request is waiting for the society admin.");
    if (p.absenceCreditRequested) lines.push("An absence credit request is waiting for the society admin.");
  } else {
    lines.push("Plan: none active.");
  }
  lines.push(
    f.unpaid.count
      ? `Unpaid bills: ${f.unpaid.count}, total ${rupees(f.unpaid.total)}${f.unpaid.overdue ? ", overdue" : ""}.`
      : "Unpaid bills: none."
  );
  if (f.maids.length === 0) lines.push("Assigned help: none.");
  for (const m of f.maids) {
    const today = m.onLeave
      ? "on leave today"
      : m.coveredBy
        ? `not coming today, ${m.coveredBy} is covering`
        : !m.dueToday
          ? "not due today"
          : m.todayStatus
            ? `marked ${m.todayStatus} today`
            : "due today, not marked yet";
    lines.push(
      `Help: ${m.name} (${m.services})` +
        (m.coveringFor ? `, substitute covering for ${m.coveringFor}` : "") +
        (m.schedule ? `, schedule ${m.schedule}` : "") +
        `, ${today}.`
    );
  }
  if (f.month) lines.push(`This month: ${f.month.present} present, ${f.month.absent} absent, ${f.month.late} late.`);
  return lines.join("\n");
}

/** How the app works — fixed, so the model never has to guess. */
export const HOW_TO = `- Substitute: on Home, under Today's help, tap Absent on the maid's card on a day she is due. That asks the society for cover; the card then names who is covering.
- Credit for a missed visit: Home > Manage plan > Report absence. The society admin reviews it.
- Pay a bill: tap Pay on the plan card on Home, or Manage plan > Invoices.
- Cancel the plan: Home > Manage plan > Cancel plan. The society admin approves it.
- Anything else (timings, changing your help, complaints): contact your society office; at the gate, the security desk can reach the admin.`;

/**
 * Quick answers built straight from the facts: what the starter questions get
 * when the model isn't downloaded yet (or can't load on this phone).
 */
export const STARTERS = [
  "Is my help coming today?",
  "How many days are left on my plan?",
  "Do I have unpaid bills?",
  "How do I get a substitute?",
] as const;

export function quickAnswer(q: string, f: Facts): string | null {
  switch (q) {
    case STARTERS[0]: {
      if (!f.maids.length) return "You don't have any help assigned right now.";
      return f.maids
        .map((m) =>
          m.onLeave
            ? `${m.name} is on leave today.`
            : m.coveredBy
              ? `${m.name} isn't coming today; ${m.coveredBy} is covering.`
              : !m.dueToday
                ? `${m.name} isn't due today.`
                : m.todayStatus === "absent"
                  ? `${m.name} was marked absent today. Your society will assign cover.`
                  : m.todayStatus
                    ? `${m.name} was marked ${m.todayStatus} today.`
                    : `Yes, ${m.name} is due today${m.schedule ? ` (${m.schedule})` : ""}.`
        )
        .join("\n");
    }
    case STARTERS[1]:
      if (!f.plan) return "You don't have an active plan.";
      return f.plan.daysLeft != null
        ? `${f.plan.daysLeft} days left on ${f.plan.name}${f.plan.endDate ? `. It ends ${f.plan.endDate}.` : "."}`
        : `Your plan is ${f.plan.status}.`;
    case STARTERS[2]:
      return f.unpaid.count
        ? `Yes: ${f.unpaid.count} unpaid, ${rupees(f.unpaid.total)}${f.unpaid.overdue ? " (overdue)" : ""}. Tap Pay on the plan card on Home.`
        : "No, all your bills are paid.";
    case STARTERS[3]:
      return "On a day your help is due, tap Absent on her card under Today's help on Home. That asks your society for a substitute, and the card shows who is covering once they assign one.";
    default:
      return null;
  }
}
