import { getMySubscriptions } from "../api/subscriptionApi";
import { getTodaysProviders, getAttendanceHistory, normalizeStatus } from "../api/attendanceApi";
import { resolveRenewalInfo } from "../subscriptionCopy";
import { formatSchedule } from "../schedule";
import { isScheduledToday } from "../../components/TodaysHelp";
import type { T, TKey } from "../translate";

/**
 * What Ask AI knows about this resident: only what the app already shows them,
 * fetched from the same endpoints the Home screen uses. Nothing here leaves the
 * phone — it goes into the on-device model's prompt and the quick answers.
 */
export type Maid = {
  name: string | null;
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
    status: "active" | "awaiting payment";
    endDate: Date | null;
    daysLeft: number | null;
    autoRenew: boolean | null;
    cancellationRequested: boolean;
    absenceCreditRequested: boolean;
  } | null;
  unpaid: { count: number; total: number; overdue: boolean };
  maids: Maid[];
  month: { present: number; absent: number; late: number } | null;
};

// The model's facts are in English (it reads them best); the quick answers below
// are built in the app's language.
const fmtDate = (d: Date, locale = "en-IN") => d.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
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
        name: (sub.plan?.name || sub.plan_name || "").replace(/_/g, " "),
        status: sub.status === "pending_payment" ? "awaiting payment" : "active",
        endDate,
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
    const nameOf = (p: any) => `${p?.first_name ?? ""} ${p?.last_name ?? ""}`.trim() || null;
    const byId = new Map<string, Maid>();
    const coverFor = new Map<string, string>();
    for (const r of rows) {
      if (r.substitute_for) coverFor.set(r.substitute_for, nameOf(r.provider) ?? "someone");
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
      `Plan: ${p.name || "your plan"}, ${p.status}.` +
        (p.endDate ? ` Ends ${fmtDate(p.endDate)}.` : "") +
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
  if (f.maids.length === 0) lines.push("Help today: nobody is scheduled to come today.");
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
      `Help: ${m.name ?? "your help"} (${m.services})` +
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
 * whether or not the model is ready, in the app's language.
 */
export const STARTERS: TKey[] = ["ai.starterToday", "ai.starterDays", "ai.starterBills", "ai.starterSubstitute"];

export function quickAnswer(starter: number, f: Facts, t: T): string | null {
  switch (starter) {
    case 0: {
      // The server's "today" list only has help due today, so an empty list
      // means nobody is coming today, not that none is assigned (same as Home).
      if (!f.maids.length) return t("ai.nobodyToday");
      return f.maids
        .map((m) => {
          const name = m.name ?? t("ai.yourHelp");
          if (m.onLeave) return t("ai.onLeave", { name });
          if (m.coveredBy) return t("ai.covered", { name, cover: m.coveredBy });
          if (!m.dueToday) return t("ai.notDue", { name });
          if (m.todayStatus === "absent") return t("ai.markedAbsent", { name });
          if (m.todayStatus === "present") return t("ai.markedPresent", { name });
          if (m.todayStatus === "late") return t("ai.markedLate", { name });
          return m.schedule ? t("ai.dueTodayAt", { name, time: m.schedule }) : t("ai.dueToday", { name });
        })
        .join("\n");
    }
    case 1: {
      if (!f.plan) return t("ai.noPlan");
      const plan = f.plan.name || t("ai.yourPlan");
      if (f.plan.daysLeft == null) return t(f.plan.status === "active" ? "ai.planActive" : "ai.planAwaiting");
      return f.plan.endDate
        ? t("ai.daysLeftEnds", { days: f.plan.daysLeft, plan, date: fmtDate(f.plan.endDate, t.locale) })
        : t("ai.daysLeft", { days: f.plan.daysLeft, plan });
    }
    case 2:
      return f.unpaid.count
        ? t(f.unpaid.overdue ? "ai.unpaidOverdue" : "ai.unpaid", { count: f.unpaid.count, amount: rupees(f.unpaid.total) })
        : t("ai.allPaid");
    case 3:
      return t("ai.substituteHow");
    default:
      return null;
  }
}
