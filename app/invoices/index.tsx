import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "../../components/ui/Text";
import SegmentedControl from "../../components/ui/SegmentedControl";
import { StatusPill } from "../../components/ui/StatusPill";
import { CustomerInvoice, getInvoices, InvoiceFilter, InvoiceList } from "../../src/api/billingApi";
import { errorMessage } from "../../src/api/client";
import { useForegroundRefresh } from "../../src/useForegroundRefresh";
import { invoiceStatus, longDate, rupees } from "../../src/billingCopy";
import { useTheme } from "../../src/ThemeContext";
import { Theme } from "../../constants/themes";
import { fonts, radii, spacing } from "../../constants/tokens";
import { T, useT } from "../../src/useT";

const FILTERS: { label: "invoices.all" | "invoices.unpaid" | "invoices.paid" | "invoices.refunds"; value: InvoiceFilter }[] = [
  { label: "invoices.all", value: "all" },
  { label: "invoices.unpaid", value: "pending" },
  { label: "invoices.paid", value: "paid" },
  { label: "invoices.refunds", value: "refunds" },
];

/** Every invoice the resident has (cancelled ones are never listed). Unpaid first. */
export default function InvoicesScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const s = useMemo(() => makeStyles(theme), [theme]);
  const t = useT();

  const [filter, setFilter] = useState(0);
  const [list, setList] = useState<InvoiceList | null>(null);
  const [items, setItems] = useState<CustomerInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (index: number, page = 1) => {
    try {
      setError(null);
      const res = await getInvoices(FILTERS[index].value, page);
      setList(res);
      setItems((prev) => (page === 1 ? res?.items ?? [] : [...prev, ...(res?.items ?? [])]));
    } catch (err) {
      setError(errorMessage(err, t("invoices.loadError")));
    }
  }, [t]);

  // Refetch on focus: coming back from a payment must show the new status.
  useFocusEffect(
    useCallback(() => {
      load(filter).finally(() => setLoading(false));
    }, [filter, load])
  );

  const onFilter = (i: number) => {
    setFilter(i);
    setLoading(true);
    setItems([]);
  };

  useForegroundRefresh(useCallback(() => load(filter), [filter, load]));

  const onRefresh = async () => {
    setRefreshing(true);
    await load(filter);
    setRefreshing(false);
  };

  const onEndReached = async () => {
    if (!list || loadingMore || list.page >= list.pages) return;
    setLoadingMore(true);
    await load(filter, list.page + 1);
    setLoadingMore(false);
  };

  const header = (
    <View>
      {!!list?.pending_count && (
        <View style={s.dueBanner}>
          <Ionicons name="alert-circle" size={18} color={theme.onHighlight} />
          <Text style={s.dueText}>
            {list.pending_count === 1 ? t("invoices.oneUnpaid") : t("invoices.manyUnpaid", { count: list.pending_count })} ·{" "}
            {t("invoices.amountDue", { amount: rupees(list.pending_amount) })}
          </Text>
        </View>
      )}
      <SegmentedControl segments={FILTERS.map((f) => t(f.label))} value={filter} onChange={onFilter} />
      <View style={{ height: spacing.lg }} />
    </View>
  );

  return (
    <View style={s.container}>
      <FlatList
        data={loading ? [] : items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={s.content}
        ListHeaderComponent={header}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.accent} />}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.4}
        ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={theme.accent} style={{ marginTop: 40 }} />
          ) : (
            <View style={s.empty}>
              <Ionicons name={error ? "cloud-offline-outline" : "receipt-outline"} size={36} color={theme.textTertiary} />
              <Text style={s.emptyTitle}>{t(error ? "invoices.loadErrorTitle" : "invoices.emptyTitle")}</Text>
              <Text style={s.emptyText}>
                {error ?? t("invoices.emptyText")}
              </Text>
            </View>
          )
        }
        ListFooterComponent={loadingMore ? <ActivityIndicator color={theme.accent} style={{ margin: 16 }} /> : null}
        renderItem={({ item }) => (
          <InvoiceRow invoice={item} styles={s} t={t} onPress={() => router.push(`/invoices/${item.id}`)} />
        )}
      />
    </View>
  );
}

function InvoiceRow({
  invoice,
  styles: s,
  t,
  onPress,
}: {
  invoice: CustomerInvoice;
  t: T;
  styles: ReturnType<typeof makeStyles>;
  onPress: () => void;
}) {
  const status = invoiceStatus(invoice, t);
  const title = invoice.plan_name || invoice.description || t("invoices.invoice");
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${rupees(invoice.total_amount)}, ${status.label}`}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={s.rowTitle} numberOfLines={1}>{title}</Text>
        <Text style={s.rowMeta}>
          {invoice.invoice_number} · {longDate(invoice.created_at.slice(0, 10), t)}
        </Text>
        <StatusPill tone={status.tone} label={status.label} style={{ alignSelf: "flex-start", marginTop: 4 }} />
      </View>
      <View style={{ alignItems: "flex-end", gap: 6 }}>
        <Text style={s.rowAmount}>{rupees(invoice.total_amount)}</Text>
        {invoice.can_pay && <Text style={s.payHint}>{t("invoices.payNowHint")}</Text>}
      </View>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    content: { padding: spacing.xl, paddingBottom: 60 },
    dueBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: t.highlight,
      borderRadius: radii.md,
      paddingVertical: 12,
      paddingHorizontal: 14,
      marginBottom: spacing.lg,
    },
    dueText: { fontFamily: fonts.bold, fontSize: 14, color: t.onHighlight },
    row: {
      flexDirection: "row",
      gap: 12,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: radii.lg,
      padding: spacing.lg,
    },
    rowTitle: { fontFamily: fonts.bold, fontSize: 15.5, color: t.text, letterSpacing: -0.2 },
    rowMeta: { fontFamily: fonts.medium, fontSize: 12.5, color: t.textTertiary },
    rowAmount: { fontFamily: fonts.bold, fontSize: 16, color: t.text },
    payHint: { fontFamily: fonts.semibold, fontSize: 13, color: t.accent },
    empty: { alignItems: "center", paddingVertical: 48, paddingHorizontal: 24, gap: 6 },
    emptyTitle: { fontFamily: fonts.bold, fontSize: 16, color: t.text, marginTop: 8 },
    emptyText: { fontFamily: fonts.medium, fontSize: 13.5, color: t.textSecondary, textAlign: "center", lineHeight: 19 },
  });
