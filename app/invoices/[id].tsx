import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "../../components/ui/Text";
import PrimaryButton from "../../components/PrimaryButton";
import { StatusPill } from "../../components/ui/StatusPill";
import { getInvoice, InvoiceDetail, InvoicePayment, payInvoice } from "../../src/api/billingApi";
import { errorMessage } from "../../src/api/client";
import {
  dateTime,
  invoiceStatus,
  invoiceTypeLabel,
  longDate,
  paymentMethodLabel,
  rupees,
} from "../../src/billingCopy";
import { shareInvoicePdf } from "../../src/payments";
import { usePayment } from "../../src/usePayment";
import { useForegroundRefresh } from "../../src/useForegroundRefresh";
import { useTheme } from "../../src/ThemeContext";
import { Theme } from "../../constants/themes";
import { fonts, radii, spacing } from "../../constants/tokens";
import { appAlert } from "../../src/appAlert";
import { T, useT } from "../../src/useT";

/**
 * One invoice. The target of every billing notification, so it also opens
 * cancelled invoices (the list never shows those).
 */
export default function InvoiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { theme } = useTheme();
  const s = useMemo(() => makeStyles(theme), [theme]);
  const t = useT();

  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setError(null);
      setInvoice(await getInvoice(id));
    } catch (err) {
      setError(errorMessage(err, t("invoices.detailLoadError")));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const { pay, busy, resultView } = usePayment(load, { leaveTo: "/(tabs)/subscriptions" });
  useForegroundRefresh(load);

  const onDownload = async () => {
    if (!invoice) return;
    setDownloading(true);
    try {
      await shareInvoicePdf(invoice.id, invoice.invoice_number);
    } catch {
      appAlert(t("invoices.pdfErrorTitle"), t("invoices.pdfErrorText"));
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <View style={[s.container, s.center]}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }

  if (!invoice) {
    return (
      <View style={[s.container, s.center, { padding: 32 }]}>
        <Ionicons name="receipt-outline" size={36} color={theme.textTertiary} />
        <Text style={s.emptyTitle}>{t("invoices.unavailable")}</Text>
        <Text style={s.emptyText}>{error}</Text>
        <PrimaryButton title={t("invoices.tryAgain")} variant="secondary" size="md" onPress={load} style={{ marginTop: 16 }} />
      </View>
    );
  }

  const status = invoiceStatus(invoice, t);
  const paidPayments = invoice.payments.filter((p) => p.status === "success");
  const attempts = invoice.payments.filter((p) => p.status !== "success");

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={s.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
          tintColor={theme.accent}
        />
      }
    >
      {/* SUMMARY */}
      <View style={s.card}>
        <View style={s.rowBetween}>
          <Text style={s.overline}>{invoiceTypeLabel(invoice.invoice_type, t)}</Text>
          <StatusPill tone={status.tone} label={status.label} />
        </View>
        <Text style={s.title}>{invoice.plan_name || invoice.description || t("invoices.invoice")}</Text>
        {!!invoice.plan_name && !!invoice.description && <Text style={s.sub}>{invoice.description}</Text>}

        <View style={s.amountRow}>
          <Text style={s.amount}>{rupees(invoice.total_amount)}</Text>
          {invoice.list_price != null && <Text style={s.listPrice}>{rupees(invoice.list_price)}</Text>}
        </View>
        {invoice.list_price != null && !!invoice.discount_note && (
          <Text style={s.discount}>
            <Ionicons name="pricetag-outline" size={12} color={theme.success} /> {invoice.discount_note}
          </Text>
        )}

        <StatusNote invoice={invoice} styles={s} t={t} />

        {invoice.can_pay && (
          <PrimaryButton
            title={t("invoices.payAmount", { amount: rupees(invoice.total_amount) })}
            icon="lock-closed"
            onPress={() => pay(invoice.id, () => payInvoice(invoice.id))}
            loading={busy === invoice.id}
            style={{ marginTop: spacing.lg }}
          />
        )}
      </View>

      {/* DETAILS */}
      <View style={s.card}>
        <Line label={t("invoices.invoiceNumber")} value={invoice.invoice_number} styles={s} />
        <Line label={t("invoices.issued")} value={longDate(invoice.created_at.slice(0, 10), t)} styles={s} />
        {invoice.status === "pending" && !!invoice.due_date && (
          <Line label={t("invoices.due")} value={longDate(invoice.due_date, t)} styles={s} danger={invoice.is_overdue} />
        )}
        {!!invoice.period_start && (
          <Line
            label={t("invoices.covers")}
            value={`${longDate(invoice.period_start.slice(0, 10), t)} – ${longDate(invoice.period_end?.slice(0, 10), t)}`}
            styles={s}
          />
        )}
        {invoice.status === "paid" && (
          <Line label={t("invoices.paidBy")} value={paymentMethodLabel(invoice.payment_method, t)} styles={s} />
        )}
        <View style={s.divider} />
        <Line label={t("invoices.amount")} value={rupees(invoice.amount)} styles={s} />
        <Line label={t("invoices.total")} value={rupees(invoice.total_amount)} styles={s} strong />
      </View>

      {/* BILL TO / FROM */}
      {(invoice.bill_to || invoice.seller) && (
        <View style={[s.card, s.parties]}>
          {invoice.bill_to && <Party title={t("invoices.billedTo")} party={invoice.bill_to} styles={s} />}
          {invoice.seller && <Party title={t("invoices.from")} party={invoice.seller} styles={s} />}
        </View>
      )}

      {/* PAYMENTS */}
      {(paidPayments.length > 0 || attempts.length > 0) && (
        <View style={s.card}>
          <Text style={s.cardTitle}>{t("invoices.payments")}</Text>
          {[...paidPayments, ...attempts].map((p) => (
            <PaymentRow key={p.id} payment={p} styles={s} t={t} theme={theme} />
          ))}
        </View>
      )}

      <PrimaryButton
        title={t("invoices.downloadPdf")}
        icon="download-outline"
        variant="secondary"
        onPress={onDownload}
        loading={downloading}
      />
      {resultView}
    </ScrollView>
  );
}

function StatusNote({ invoice, styles: s, t }: { invoice: InvoiceDetail; styles: Styles; t: T }) {
  let text: string | null = null;
  switch (invoice.status) {
    case "pending":
      text = invoice.is_overdue
        ? t("invoices.noteOverdue")
        : invoice.invoice_type === "new"
          ? t("invoices.noteNewPlan")
          : null;
      break;
    case "partially_paid":
      text = t("invoices.notePartlyPaid");
      break;
    case "refund_due":
      text = t("invoices.noteRefundDue");
      break;
    case "cancelled":
      text = invoice.cancellation_reason
        ? t("invoices.noteCancelledReason", { reason: invoice.cancellation_reason })
        : t("invoices.noteCancelled");
      break;
  }
  return text ? <Text style={s.note}>{text}</Text> : null;
}

function Line({
  label,
  value,
  styles: s,
  strong,
  danger,
}: {
  label: string;
  value: string;
  styles: Styles;
  strong?: boolean;
  danger?: boolean;
}) {
  return (
    <View style={s.line}>
      <Text style={s.lineLabel}>{label}</Text>
      <Text style={[s.lineValue, strong && s.lineStrong, danger && s.lineDanger]} selectable>
        {value}
      </Text>
    </View>
  );
}

function Party({ title, party, styles: s }: { title: string; party: NonNullable<InvoiceDetail["seller"]>; styles: Styles }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={s.overline}>{title}</Text>
      {!!party.name && <Text style={s.partyName}>{party.name}</Text>}
      {!!party.address && <Text style={s.partyText}>{party.address}</Text>}
      {!!party.phone && <Text style={s.partyText}>{party.phone}</Text>}
    </View>
  );
}

function PaymentRow({ payment: p, styles: s, t, theme }: { payment: InvoicePayment; styles: Styles; t: T; theme: Theme }) {
  const ok = p.status === "success";
  const failed = p.status === "failed";
  return (
    <View style={s.payment}>
      <Ionicons
        name={ok ? "checkmark-circle" : failed ? "close-circle" : "time"}
        size={18}
        color={ok ? theme.success : failed ? theme.danger : theme.warning}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.paymentTitle}>
          {rupees(p.amount)} · {paymentMethodLabel(p.method, t)}
          {failed ? ` · ${t("invoices.failed")}` : p.status === "pending" ? ` · ${t("invoices.processing")}` : ""}
        </Text>
        <Text style={s.paymentMeta}>{dateTime(p.paid_at ?? p.created_at, t)}</Text>
        {failed && !!p.failure_reason && <Text style={s.paymentFail}>{p.failure_reason}</Text>}
        {!!p.reference && (
          <Text style={s.paymentMeta} selectable>
            {t("invoices.ref", { ref: p.reference })}
          </Text>
        )}
      </View>
    </View>
  );
}

type Styles = ReturnType<typeof makeStyles>;

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    center: { alignItems: "center", justifyContent: "center" },
    content: { padding: spacing.xl, paddingBottom: 60, gap: spacing.md },
    card: {
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: radii.lg,
      padding: spacing.lg,
    },
    rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    overline: {
      fontFamily: fonts.semibold,
      fontSize: 11,
      letterSpacing: 1.1,
      textTransform: "uppercase",
      color: t.textTertiary,
    },
    title: { fontFamily: fonts.serifSemibold, fontSize: 24, color: t.text, letterSpacing: -0.4, marginTop: 10 },
    sub: { fontFamily: fonts.medium, fontSize: 13.5, color: t.textSecondary, marginTop: 2 },
    amountRow: { flexDirection: "row", alignItems: "baseline", gap: 10, marginTop: 14 },
    amount: { fontFamily: fonts.bold, fontSize: 30, color: t.text, letterSpacing: -0.8 },
    listPrice: {
      fontFamily: fonts.medium,
      fontSize: 16,
      color: t.textTertiary,
      textDecorationLine: "line-through",
    },
    discount: { fontFamily: fonts.semibold, fontSize: 13, color: t.success, marginTop: 4 },
    note: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 19, color: t.textSecondary, marginTop: 12 },
    cardTitle: { fontFamily: fonts.bold, fontSize: 15, color: t.text, marginBottom: 4 },
    line: { flexDirection: "row", justifyContent: "space-between", gap: 16, paddingVertical: 6 },
    lineLabel: { fontFamily: fonts.medium, fontSize: 13.5, color: t.textSecondary },
    lineValue: { fontFamily: fonts.semibold, fontSize: 13.5, color: t.text, flexShrink: 1, textAlign: "right" },
    lineStrong: { fontFamily: fonts.bold, fontSize: 15 },
    lineDanger: { color: t.danger },
    divider: { height: 1, backgroundColor: t.divider, marginVertical: 6 },
    parties: { flexDirection: "row", gap: spacing.lg },
    partyName: { fontFamily: fonts.bold, fontSize: 14, color: t.text, marginTop: 4 },
    partyText: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17, color: t.textSecondary },
    payment: { flexDirection: "row", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: t.divider },
    paymentTitle: { fontFamily: fonts.semibold, fontSize: 14, color: t.text },
    paymentMeta: { fontFamily: fonts.medium, fontSize: 12, color: t.textTertiary },
    paymentFail: { fontFamily: fonts.medium, fontSize: 12.5, color: t.danger },
    emptyTitle: { fontFamily: fonts.bold, fontSize: 16, color: t.text, marginTop: 10 },
    emptyText: { fontFamily: fonts.medium, fontSize: 13.5, color: t.textSecondary, textAlign: "center", marginTop: 4 },
  });
